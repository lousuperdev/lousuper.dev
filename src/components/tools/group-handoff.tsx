"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CHUNK_PAYLOAD_BYTES,
  ChunkDigestTracker,
  chunkCountFor,
  chunkRange,
  decodeChunkFrame,
  encodeChunkFrame,
  normalizeRoomCode,
  packSignal,
  parseControlMessage,
  unpackSignal,
  type HandoffFileMeta,
} from "@/lib/tools/handoff";
import { formatBytes } from "@/lib/tools/compression";
import {
  ActionButton,
  CopyButton,
  ErrorBox,
  Field,
  inputClass,
  textareaClass,
} from "@/components/ui";

// THE HANDOFF — browser-to-browser file transfer over WebRTC.
//
// The peer engine lives here; the pure protocol machinery (framing,
// chunking, hashing, codes) lives in @/lib/tools/handoff and is unit
// tested. Two ways to introduce the browsers:
//   quick  — a six-letter room code via this site's own tiny signaling
//            endpoint (in-memory SDP blobs, gone in ten minutes);
//   manual — copy-paste codes, so not even the meeting touches a server.
// Either way the files themselves move only between the two browsers,
// DTLS-encrypted, and no TURN relay exists: if the networks cannot
// reach each other directly, the handoff honestly fails instead of
// quietly routing your files through us.

const EVERYDAY_COLOR = "#ff8a5c"; // Everyday workshop color

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

const HIGH_WATER = 1 << 20; // stop sending at 1 MiB buffered
const LOW_WATER = 1 << 18; // resume at 256 KiB

type Role = "send" | "receive";
type Transport = "quick" | "manual";
type Phase =
  | "idle"
  | "preparing"
  | "waiting"
  | "connecting"
  | "transferring"
  | "done"
  | "error";

interface OutFile {
  file: File;
  sent: number;
  digest?: string;
  status: "queued" | "sending" | "sent";
}

interface InFile {
  id: number;
  name: string;
  size: number;
  type: string;
  received: number;
  status: "receiving" | "verified" | "mismatch";
  digest?: string;
  url?: string;
}

interface IncomingWork {
  meta: HandoffFileMeta;
  parts: Uint8Array[];
  received: number;
  tracker: ChunkDigestTracker;
}

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 6000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      pc.removeEventListener("icegatheringstatechange", onChange);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    pc.addEventListener("icegatheringstatechange", onChange);
    setTimeout(finish, timeoutMs);
  });
}

function waitForDrain(channel: RTCDataChannel): Promise<void> {
  if (channel.bufferedAmount <= HIGH_WATER) return Promise.resolve();
  return new Promise((resolve) => {
    const cleanup = () => {
      channel.removeEventListener("bufferedamountlow", onLow);
      clearInterval(timer);
    };
    const onLow = () => {
      cleanup();
      resolve();
    };
    const timer = setInterval(() => {
      if (channel.bufferedAmount <= LOW_WATER || channel.readyState !== "open") {
        cleanup();
        resolve();
      }
    }, 100);
    channel.addEventListener("bufferedamountlow", onLow);
  });
}

/** A share link arrives as /tools/file-handoff#join=CODE — the fragment
    never reaches any server; only this page reads it. */
function joinCodeFromHash(): string | null {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/join=([A-Za-z0-9-]+)/);
  return match ? normalizeRoomCode(match[1]) : null;
}

function pct(done: number, total: number): number {
  if (total <= 0) return 100;
  return Math.min(100, Math.floor((done / total) * 100));
}

function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-pane3" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${value}%`, backgroundColor: color }} />
    </div>
  );
}

export function FileHandoff() {
  const [initialJoin] = useState<string | null>(joinCodeFromHash);
  const [role, setRole] = useState<Role>(initialJoin ? "receive" : "send");
  const [transport, setTransport] = useState<Transport>("quick");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);

  // sender state
  const [outFiles, setOutFiles] = useState<OutFile[]>([]);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [offerCode, setOfferCode] = useState("");
  const [answerPaste, setAnswerPaste] = useState("");

  // receiver state
  const [codeInput, setCodeInput] = useState(initialJoin ?? "");
  const [offerPaste, setOfferPaste] = useState("");
  const [answerCode, setAnswerCode] = useState("");
  const [inFiles, setInFiles] = useState<InFile[]>([]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const incomingRef = useRef<Map<number, IncomingWork>>(new Map());
  const outFilesRef = useRef<OutFile[]>([]);
  const roomRef = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("idle");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const fail = useCallback((message: string) => {
    setError(message);
    setPhase("error");
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const teardown = useCallback(
    (deleteRoom: boolean) => {
      stopPolling();
      try {
        channelRef.current?.close();
        pcRef.current?.close();
      } catch {
        /* already closed */
      }
      channelRef.current = null;
      pcRef.current = null;
      if (deleteRoom && roomRef.current) {
        void fetch(`/api/handoff/${roomRef.current}`, {
          method: "DELETE",
          keepalive: true,
        }).catch(() => {});
      }
      roomRef.current = null;
      incomingRef.current = new Map();
      chainRef.current = Promise.resolve();
    },
    [stopPolling]
  );

  useEffect(() => {
    return () => teardown(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = useCallback(() => {
    teardown(true);
    setOutFiles([]);
    outFilesRef.current = [];
    setInFiles([]);
    setRoomCode(null);
    setOfferCode("");
    setAnswerPaste("");
    setOfferPaste("");
    setAnswerCode("");
    setError(null);
    setPhase("idle");
  }, [teardown]);

  const switchRole = (next: Role) => {
    if (phase !== "idle") reset();
    setRole(next);
  };

  // ------------------------------------------------------------ sending

  const sendAllFiles = useCallback(
    async (channel: RTCDataChannel) => {
      const files = outFilesRef.current.map((o) => o.file);
      const meta = {
        t: "meta",
        files: files.map((f, i) => ({ id: i, name: f.name, size: f.size, type: f.type })),
      };
      channel.send(JSON.stringify(meta));
      setPhase("transferring");

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setOutFiles((prev) =>
          prev.map((o, j) => (j === i ? { ...o, status: "sending" } : o))
        );
        const tracker = new ChunkDigestTracker();
        const count = chunkCountFor(file.size);
        for (let c = 0; c < count; c++) {
          if (channel.readyState !== "open") throw new Error("connection closed");
          const { start, end } = chunkRange(file.size, c);
          const bytes = new Uint8Array(await file.slice(start, end).arrayBuffer());
          await tracker.add(bytes);
          await waitForDrain(channel);
          channel.send(encodeChunkFrame(i, c, bytes));
          setOutFiles((prev) =>
            prev.map((o, j) => (j === i ? { ...o, sent: end } : o))
          );
        }
        const digest = await tracker.rootHex();
        channel.send(JSON.stringify({ t: "file-done", id: i, digest }));
        setOutFiles((prev) =>
          prev.map((o, j) => (j === i ? { ...o, status: "sent", digest } : o))
        );
      }
      channel.send(JSON.stringify({ t: "all-done" }));
      setPhase("done");
    },
    []
  );

  // ------------------------------------------------------------ receiving

  const handleControl = useCallback(
    async (raw: string) => {
      const msg = parseControlMessage(raw);
      if (!msg) return;
      if (msg.t === "meta") {
        const list: InFile[] = msg.files.map((f) => ({
          id: f.id,
          name: f.name,
          size: f.size,
          type: f.type,
          received: 0,
          status: "receiving" as const,
        }));
        for (const f of msg.files) {
          incomingRef.current.set(f.id, {
            meta: f,
            parts: [],
            received: 0,
            tracker: new ChunkDigestTracker(),
          });
        }
        setInFiles(list);
        setPhase("transferring");
      } else if (msg.t === "file-done") {
        const work = incomingRef.current.get(msg.id);
        if (!work) return;
        const root = await work.tracker.rootHex();
        const ok = root === msg.digest;
        const url = ok
          ? URL.createObjectURL(
              new Blob(work.parts as BlobPart[], { type: work.meta.type || "application/octet-stream" })
            )
          : undefined;
        setInFiles((prev) =>
          prev.map((f) =>
            f.id === msg.id
              ? { ...f, status: ok ? "verified" : "mismatch", digest: root, url }
              : f
          )
        );
      } else if (msg.t === "all-done") {
        setPhase("done");
      }
    },
    []
  );

  const wireChannel = useCallback(
    (channel: RTCDataChannel, isSender: boolean) => {
      channelRef.current = channel;
      channel.binaryType = "arraybuffer";
      channel.bufferedAmountLowThreshold = LOW_WATER;

      channel.onmessage = (event) => {
        // Serialize all message work: chunk hashing is async, and the
        // digest is order-sensitive, so nothing may overtake anything.
        chainRef.current = chainRef.current.then(async () => {
          if (typeof event.data === "string") {
            await handleControl(event.data);
            return;
          }
          const frame = decodeChunkFrame(new Uint8Array(event.data as ArrayBuffer));
          if (!frame) return;
          const work = incomingRef.current.get(frame.fileId);
          if (!work) return;
          await work.tracker.add(frame.payload);
          work.parts.push(frame.payload);
          work.received += frame.payload.length;
          const received = work.received;
          setInFiles((prev) =>
            prev.map((f) => (f.id === frame.fileId ? { ...f, received } : f))
          );
        });
      };

      channel.onopen = () => {
        if (isSender) {
          void sendAllFiles(channel).catch(() =>
            fail("The connection closed while sending. Start a new handoff and try again.")
          );
        } else {
          setPhase("connecting");
        }
      };
      channel.onclose = () => {
        if (phaseRef.current !== "done" && phaseRef.current !== "error") {
          setError("The other side closed the connection.");
        }
      };
    },
    [fail, handleControl, sendAllFiles]
  );

  const makePeer = useCallback(
    (isSender: boolean): RTCPeerConnection => {
      if (typeof RTCPeerConnection === "undefined") {
        throw new Error(
          "This browser doesn't offer WebRTC (or the page isn't on a secure connection), so a direct handoff can't run here."
        );
      }
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          fail(
            "The two browsers couldn't reach each other directly. Some office, school, and mobile networks block direct connections — and we run no relay for your files, by design, so there is no fallback path through our server. Try both devices on the same Wi-Fi, or use the DEAD DROP stack (in Stacks) for leave-it-and-link delivery instead."
          );
        } else if (pc.connectionState === "connected" && !isSender) {
          setPhase("transferring");
        }
      };
      if (isSender) {
        wireChannel(pc.createDataChannel("handoff"), true);
      } else {
        pc.ondatachannel = (event) => wireChannel(event.channel, false);
      }
      return pc;
    },
    [fail, wireChannel]
  );

  // ------------------------------------------------------------ quick mode

  const senderQuick = async () => {
    if (outFilesRef.current.length === 0) return;
    setError(null);
    setPhase("preparing");
    try {
      const pc = makePeer(true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceComplete(pc);
      const sdp = pc.localDescription?.sdp;
      if (!sdp) throw new Error("no local description");

      const created = await fetch("/api/handoff", { method: "POST" });
      if (!created.ok) throw new Error("create failed");
      const { code } = (await created.json()) as { code: string };
      roomRef.current = code;
      setRoomCode(code);

      const posted = await fetch(`/api/handoff/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "offer", sdp }),
      });
      if (!posted.ok) throw new Error("offer post failed");

      setPhase("waiting");
      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/handoff/${code}`);
          if (res.status === 404) {
            stopPolling();
            fail("The room expired before anyone joined — rooms live for ten minutes. Start a new handoff.");
            return;
          }
          if (!res.ok) return;
          const data = (await res.json()) as { answer: string | null };
          if (data.answer) {
            stopPolling();
            setPhase("connecting");
            await pc.setRemoteDescription({ type: "answer", sdp: data.answer });
          }
        } catch {
          /* transient network noise — keep polling */
        }
      }, 1200);
    } catch {
      fail("Couldn't set up the handoff room. Check your connection and try again.");
    }
  };

  const receiverQuick = async () => {
    const code = normalizeRoomCode(codeInput);
    if (!code) {
      setError("That doesn't look like a handoff code — six letters and numbers, like K7QW2Z.");
      return;
    }
    setError(null);
    setPhase("preparing");
    roomRef.current = code;
    try {
      // The sender may still be posting their offer; poll briefly for it.
      let offer: string | null = null;
      for (let attempt = 0; attempt < 50 && !offer; attempt++) {
        const res = await fetch(`/api/handoff/${code}`);
        if (res.status === 404) {
          fail("No room with that code — it may have expired (rooms live ten minutes) or the code is mistyped.");
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { offer: string | null };
          offer = data.offer;
        }
        if (!offer) await new Promise((r) => setTimeout(r, 1200));
      }
      if (!offer) {
        fail("The sender's offer never arrived. Ask them to start a fresh handoff.");
        return;
      }
      const pc = makePeer(false);
      await pc.setRemoteDescription({ type: "offer", sdp: offer });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceComplete(pc);
      const sdp = pc.localDescription?.sdp;
      if (!sdp) throw new Error("no local description");
      const posted = await fetch(`/api/handoff/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "answer", sdp }),
      });
      if (!posted.ok) throw new Error("answer post failed");
      setPhase("connecting");
    } catch {
      fail("Couldn't join that handoff. Check the code and your connection, then try again.");
    }
  };

  // ------------------------------------------------------------ manual mode

  const senderManualOffer = async () => {
    if (outFilesRef.current.length === 0) return;
    setError(null);
    setPhase("preparing");
    try {
      const pc = makePeer(true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceComplete(pc);
      const sdp = pc.localDescription?.sdp;
      if (!sdp) throw new Error("no local description");
      setOfferCode(packSignal({ kind: "offer", sdp }));
      setPhase("waiting");
    } catch {
      fail("Couldn't create an offer code in this browser.");
    }
  };

  const senderManualAnswer = async () => {
    const blob = unpackSignal(answerPaste);
    if (!blob || blob.kind !== "answer") {
      setError("That isn't an answer code — it should be the long code the receiver's page produced.");
      return;
    }
    setError(null);
    setPhase("connecting");
    try {
      await pcRef.current?.setRemoteDescription({ type: "answer", sdp: blob.sdp });
    } catch {
      fail("That answer code didn't fit this handoff. Make sure it's the one made for your offer code, then try again.");
    }
  };

  const receiverManualAnswer = async () => {
    const blob = unpackSignal(offerPaste);
    if (!blob || blob.kind !== "offer") {
      setError("That isn't an offer code — it should be the long code the sender's page produced.");
      return;
    }
    setError(null);
    setPhase("preparing");
    try {
      const pc = makePeer(false);
      await pc.setRemoteDescription({ type: "offer", sdp: blob.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceComplete(pc);
      const sdp = pc.localDescription?.sdp;
      if (!sdp) throw new Error("no local description");
      setAnswerCode(packSignal({ kind: "answer", sdp }));
      setPhase("connecting");
    } catch {
      fail("Couldn't build an answer from that code. Ask the sender for a fresh offer code.");
    }
  };

  // ------------------------------------------------------------ file picking

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next: OutFile[] = [...outFilesRef.current];
    for (const file of Array.from(list)) {
      next.push({ file, sent: 0, status: "queued" });
    }
    outFilesRef.current = next;
    setOutFiles(next);
  };

  const removeFile = (index: number) => {
    const next = outFilesRef.current.filter((_, j) => j !== index);
    outFilesRef.current = next;
    setOutFiles(next);
  };

  // ------------------------------------------------------------ render

  const busy = phase !== "idle" && phase !== "error";
  const shareLink =
    roomCode && typeof window !== "undefined"
      ? `${window.location.origin}/tools/file-handoff#join=${roomCode}`
      : "";

  const toggleBtn = (active: boolean) =>
    `rounded-md px-4 py-2 font-display text-sm font-medium transition ${
      active
        ? "bg-pane3 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]"
        : "text-zinc-400 hover:text-zinc-200"
    }`;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-pane px-4 py-3 text-sm text-zinc-300">
        <p>
          <strong className="text-zinc-100">How this works:</strong> the two browsers meet,
          then the files stream <em>directly between them</em>, encrypted by WebRTC. No copy
          of any file ever touches a server — there is nothing here to store, leak, or subpoena.
        </p>
        <p className="mt-2 text-zinc-400">
          What a server <em>can</em> see: in quick mode, this site briefly holds the two
          connection offers (small text that includes network addresses — that&apos;s how browsers
          find each other) in memory for up to ten minutes, then deletes them. File names,
          sizes, and contents are never in them. Public STUN servers (Google and Cloudflare)
          help the browsers discover their own addresses and see the lookup, like any DNS
          query. Manual mode skips even that: no server is involved at all. We run no relay —
          if the two networks can&apos;t reach each other directly, the handoff won&apos;t start,
          rather than quietly routing your files through us.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-line bg-pane p-1" role="tablist" aria-label="Role">
          <button type="button" className={toggleBtn(role === "send")} onClick={() => switchRole("send")}>
            Send files
          </button>
          <button type="button" className={toggleBtn(role === "receive")} onClick={() => switchRole("receive")}>
            Receive files
          </button>
        </div>
        <div className="flex rounded-lg border border-line bg-pane p-1" role="tablist" aria-label="Connection mode">
          <button
            type="button"
            className={toggleBtn(transport === "quick")}
            onClick={() => { if (phase !== "idle") reset(); setTransport("quick"); }}
          >
            Quick code
          </button>
          <button
            type="button"
            className={toggleBtn(transport === "manual")}
            onClick={() => { if (phase !== "idle") reset(); setTransport("manual"); }}
          >
            Manual (no server)
          </button>
        </div>
        {phase !== "idle" && (
          <button type="button" onClick={reset} className="font-display text-sm text-zinc-400 underline decoration-dotted hover:text-zinc-200">
            Start over
          </button>
        )}
      </div>

      <ErrorBox message={error} />

      {role === "send" && (
        <section className="space-y-4">
          <div
            className="rounded-lg border border-dashed border-line bg-pane px-4 py-6 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy) addFiles(e.dataTransfer.files);
            }}
          >
            <p className="text-sm text-zinc-300">Drag files here, or</p>
            <label className="mt-3 inline-block cursor-pointer rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3">
              Choose files
              <input
                type="file"
                multiple
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="mt-3 text-xs text-zinc-500">
              Files are read chunk by chunk ({formatBytes(CHUNK_PAYLOAD_BYTES)} at a time) — nothing is uploaded anywhere, ever.
            </p>
          </div>

          {outFiles.length > 0 && (
            <ul className="space-y-3">
              {outFiles.map((o, i) => (
                <li key={`${o.file.name}-${i}`} className="rounded-lg border border-line bg-pane px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm text-zinc-100">{o.file.name}</span>
                    <span className="shrink-0 font-mono text-xs text-zinc-400">
                      {formatBytes(o.sent)} / {formatBytes(o.file.size)}
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={pct(o.sent, o.file.size)} color={EVERYDAY_COLOR} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-500">
                    <span>
                      {o.status === "sent"
                        ? `Sent · SHA-256 ${o.digest?.slice(0, 16)}…`
                        : o.status === "sending"
                          ? "Sending…"
                          : "Ready"}
                    </span>
                    {phase === "idle" && (
                      <button type="button" onClick={() => removeFile(i)} className="text-zinc-400 underline decoration-dotted hover:text-zinc-200">
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {phase === "idle" &&
            (transport === "quick" ? (
              <ActionButton primary onClick={() => void senderQuick()}>
                Create handoff
              </ActionButton>
            ) : (
              <ActionButton primary onClick={() => void senderManualOffer()}>
                Create offer code
              </ActionButton>
            ))}

          {transport === "quick" && roomCode && phase !== "idle" && (
            <div className="space-y-3 rounded-lg border border-line bg-pane px-4 py-4">
              <p className="text-sm text-zinc-300">
                Give the receiver this code — or send them the link. The room lives for ten minutes.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-display text-3xl font-bold tracking-[0.3em] text-white">{roomCode}</span>
                <CopyButton text={roomCode} label="Copy code" />
                <CopyButton text={shareLink} label="Copy link" />
              </div>
              <p className="text-xs text-zinc-500">
                {phase === "waiting"
                  ? "Waiting for the receiver to join…"
                  : phase === "connecting"
                    ? "They're in — connecting directly…"
                    : phase === "transferring"
                      ? "Connected. Files are flowing browser to browser."
                      : phase === "done"
                        ? "Handoff complete — every file arrived and was verified on the other side."
                        : ""}
              </p>
            </div>
          )}

          {transport === "manual" && offerCode && (
            <div className="space-y-4">
              <Field label="Step 1 — send this offer code to the receiver (any channel you trust)">
                <textarea readOnly rows={5} value={offerCode} className={textareaClass} aria-label="Offer code" />
              </Field>
              <div className="flex gap-2">
                <CopyButton text={offerCode} label="Copy offer code" />
              </div>
              <Field label="Step 2 — paste the answer code they send back">
                <textarea
                  rows={5}
                  value={answerPaste}
                  onChange={(e) => setAnswerPaste(e.target.value)}
                  className={textareaClass}
                  placeholder="Paste the receiver's answer code here…"
                  aria-label="Answer code"
                />
              </Field>
              <ActionButton primary onClick={() => void senderManualAnswer()}>
                Connect
              </ActionButton>
            </div>
          )}
        </section>
      )}

      {role === "receive" && (
        <section className="space-y-4">
          {transport === "quick" && phase === "idle" && (
            <div className="space-y-3">
              <Field label="Handoff code from the sender">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  className={inputClass + " font-mono uppercase tracking-[0.3em]"}
                  placeholder="K7QW2Z"
                  maxLength={10}
                  aria-label="Handoff code"
                />
              </Field>
              <ActionButton primary onClick={() => void receiverQuick()}>
                Join handoff
              </ActionButton>
            </div>
          )}
          {transport === "quick" && phase !== "idle" && inFiles.length === 0 && phase !== "done" && (
            <p className="text-sm text-zinc-400">
              {phase === "preparing"
                ? "Looking for the sender…"
                : "Connected — waiting for the files to start arriving…"}
            </p>
          )}

          {transport === "manual" && (
            <div className="space-y-4">
              <Field label="Step 1 — paste the sender's offer code">
                <textarea
                  rows={5}
                  value={offerPaste}
                  onChange={(e) => setOfferPaste(e.target.value)}
                  className={textareaClass}
                  placeholder="Paste the sender's offer code here…"
                  aria-label="Offer code"
                />
              </Field>
              <ActionButton primary onClick={() => void receiverManualAnswer()}>
                Build my answer code
              </ActionButton>
              {answerCode && (
                <>
                  <Field label="Step 2 — send this answer code back to the sender">
                    <textarea readOnly rows={5} value={answerCode} className={textareaClass} aria-label="Answer code" />
                  </Field>
                  <CopyButton text={answerCode} label="Copy answer code" />
                  <p className="text-xs text-zinc-500">
                    Once the sender pastes it, the connection opens and the files arrive below.
                  </p>
                </>
              )}
            </div>
          )}

          {inFiles.length > 0 && (
            <ul className="space-y-3">
              {inFiles.map((f) => (
                <li key={f.id} className="rounded-lg border border-line bg-pane px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm text-zinc-100">{f.name}</span>
                    <span className="shrink-0 font-mono text-xs text-zinc-400">
                      {formatBytes(f.received)} / {formatBytes(f.size)}
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={pct(f.received, f.size)} color={EVERYDAY_COLOR} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className="text-zinc-500">
                      {f.status === "verified"
                        ? `✓ Verified — SHA-256 ${f.digest?.slice(0, 16)}… matches the sender's`
                        : f.status === "mismatch"
                          ? "✗ Digest mismatch — the file arrived damaged. Ask for a fresh handoff."
                          : "Receiving…"}
                    </span>
                    {f.status === "verified" && f.url && (
                      <a
                        href={f.url}
                        download={f.name}
                        className="rounded-md border border-line bg-pane2 px-3 py-1.5 font-display font-medium text-zinc-200 transition hover:bg-pane3"
                      >
                        Download
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {phase === "done" && inFiles.length > 0 && (
            <p className="text-sm text-zinc-300">
              Handoff complete. Files live in this tab until you download them — leaving the page discards them.
            </p>
          )}
        </section>
      )}

      <p className="text-xs text-zinc-500">
        Both people keep this page open until the bars finish — a handoff is a live pass, not a mailbox.
        Need leave-it-and-link instead? The DEAD DROP and SPECIAL DELIVERY stacks in{" "}
        <Link href="/stacks" className="underline decoration-dotted hover:text-zinc-200">
          Stacks
        </Link>{" "}
        run that on your own server.
      </p>
    </div>
  );
}
