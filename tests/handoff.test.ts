import { describe, it, expect } from "vitest";
import {
  CHUNK_PAYLOAD_BYTES,
  FRAME_HEADER_BYTES,
  ChunkDigestTracker,
  bytesToHex,
  chunkCountFor,
  chunkRange,
  decodeChunkFrame,
  encodeChunkFrame,
  generateRoomCode,
  normalizeRoomCode,
  packSignal,
  parseControlMessage,
  sha256,
  unpackSignal,
  ROOM_CODE_ALPHABET,
} from "@/lib/tools/handoff";
import {
  MAX_SIGNAL_CHARS,
  ROOM_TTL_MS,
  closeRoom,
  createRoom,
  getRoom,
  roomCount,
  setSignal,
} from "@/app/api/handoff/rooms";

describe("handoff framing", () => {
  it("round-trips a chunk frame", () => {
    const payload = new Uint8Array([9, 8, 7, 6, 5]);
    const frame = new Uint8Array(encodeChunkFrame(3, 17, payload));
    expect(frame.length).toBe(FRAME_HEADER_BYTES + payload.length);
    const decoded = decodeChunkFrame(frame);
    expect(decoded).not.toBeNull();
    expect(decoded?.fileId).toBe(3);
    expect(decoded?.chunkIndex).toBe(17);
    expect([...(decoded?.payload ?? [])]).toEqual([9, 8, 7, 6, 5]);
  });

  it("round-trips an empty payload and large ids", () => {
    const frame = new Uint8Array(encodeChunkFrame(4294967295, 2147483647, new Uint8Array(0)));
    const decoded = decodeChunkFrame(frame);
    expect(decoded?.fileId).toBe(4294967295);
    expect(decoded?.chunkIndex).toBe(2147483647);
    expect(decoded?.payload.length).toBe(0);
  });

  it("rejects malformed frames", () => {
    expect(decodeChunkFrame(new Uint8Array(4))).toBeNull(); // too short
    const good = new Uint8Array(encodeChunkFrame(0, 0, new Uint8Array([1])));
    const badVersion = new Uint8Array(good);
    badVersion[0] = 99;
    expect(decodeChunkFrame(badVersion)).toBeNull();
    const badKind = new Uint8Array(good);
    badKind[1] = 7;
    expect(decodeChunkFrame(badKind)).toBeNull();
    const truncated = good.subarray(0, good.length - 1);
    expect(decodeChunkFrame(truncated)).toBeNull();
    const padded = new Uint8Array(good.length + 1);
    padded.set(good);
    expect(decodeChunkFrame(padded)).toBeNull(); // trailing byte = length lie
  });
});

describe("handoff chunk planning", () => {
  it("counts chunks at the boundaries", () => {
    expect(chunkCountFor(0)).toBe(0);
    expect(chunkCountFor(-5)).toBe(0);
    expect(chunkCountFor(1)).toBe(1);
    expect(chunkCountFor(CHUNK_PAYLOAD_BYTES)).toBe(1);
    expect(chunkCountFor(CHUNK_PAYLOAD_BYTES + 1)).toBe(2);
    expect(chunkCountFor(CHUNK_PAYLOAD_BYTES * 3)).toBe(3);
  });

  it("ranges tile the file exactly, last chunk clamped", () => {
    const size = CHUNK_PAYLOAD_BYTES * 2 + 123;
    const ranges = [0, 1, 2].map((i) => chunkRange(size, i));
    expect(ranges[0]).toEqual({ start: 0, end: CHUNK_PAYLOAD_BYTES });
    expect(ranges[1]).toEqual({ start: CHUNK_PAYLOAD_BYTES, end: CHUNK_PAYLOAD_BYTES * 2 });
    expect(ranges[2]).toEqual({ start: CHUNK_PAYLOAD_BYTES * 2, end: size });
  });
});

describe("handoff digest tracker", () => {
  it("hashes the empty file to the known SHA-256 of nothing", async () => {
    const tracker = new ChunkDigestTracker();
    expect(tracker.chunkCount).toBe(0);
    expect(await tracker.rootHex()).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
  });

  it("root is SHA-256 over the concatenated chunk digests", async () => {
    const abc = new TextEncoder().encode("abc");
    const tracker = new ChunkDigestTracker();
    await tracker.add(abc);
    // Compose the expectation by hand from the primitive: root must be
    // the hash of exactly the chunk digest bytes, nothing else.
    const chunkDigest = await sha256(abc);
    expect(bytesToHex(await sha256(chunkDigest))).toBe(await tracker.rootHex());
    // and the primitive itself matches the published vector for "abc"
    expect(bytesToHex(await sha256(abc))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("is sensitive to chunk order and to content", async () => {
    const a = new TextEncoder().encode("alpha");
    const b = new TextEncoder().encode("beta");
    const ab = new ChunkDigestTracker();
    await ab.add(a);
    await ab.add(b);
    const ba = new ChunkDigestTracker();
    await ba.add(b);
    await ba.add(a);
    expect(await ab.rootHex()).not.toBe(await ba.rootHex());

    const tampered = new ChunkDigestTracker();
    await tampered.add(a);
    await tampered.add(new TextEncoder().encode("betb")); // one byte off
    expect(await tampered.rootHex()).not.toBe(await ab.rootHex());
  });

  it("sender and receiver computations agree chunk-for-chunk", async () => {
    const size = CHUNK_PAYLOAD_BYTES * 2 + 500;
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) bytes[i] = (i * 31) % 256;
    const sender = new ChunkDigestTracker();
    const receiver = new ChunkDigestTracker();
    for (let c = 0; c < chunkCountFor(size); c++) {
      const { start, end } = chunkRange(size, c);
      const slice = bytes.subarray(start, end);
      await sender.add(slice);
      // receiver sees the payload through a frame, as on the wire
      const frame = decodeChunkFrame(new Uint8Array(encodeChunkFrame(0, c, slice)));
      await receiver.add(frame!.payload);
    }
    expect(await receiver.rootHex()).toBe(await sender.rootHex());
  });
});

describe("handoff room codes", () => {
  it("generates codes from the unambiguous alphabet only", () => {
    expect(generateRoomCode(() => 0)).toBe("AAAAAA");
    const last = ROOM_CODE_ALPHABET[ROOM_CODE_ALPHABET.length - 1];
    expect(generateRoomCode(() => 0.999999)).toBe(last.repeat(6));
    for (let i = 0; i < 50; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      for (const ch of code) expect(ROOM_CODE_ALPHABET).toContain(ch);
    }
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[ILO01]/);
  });

  it("normalizes human-typed codes and rejects non-codes", () => {
    expect(normalizeRoomCode("k7qw2z")).toBe("K7QW2Z");
    expect(normalizeRoomCode(" K7-QW 2Z ")).toBe("K7QW2Z");
    expect(normalizeRoomCode("K7QW2")).toBeNull();
    expect(normalizeRoomCode("K7QW2ZZ")).toBeNull();
    expect(normalizeRoomCode("IO0O1L")).toBeNull(); // every char a look-alike
    expect(normalizeRoomCode("")).toBeNull();
  });
});

describe("handoff manual signaling", () => {
  const SDP = "v=0\r\no=- 4611733059483952912 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\n";

  it("round-trips an offer through the packed code", () => {
    const packed = packSignal({ kind: "offer", sdp: SDP });
    expect(packed).not.toMatch(/[+/=]/); // base64url, paste-safe
    expect(unpackSignal(packed)).toEqual({ kind: "offer", sdp: SDP });
    expect(unpackSignal(`  ${packed}\n`)).toEqual({ kind: "offer", sdp: SDP });
  });

  it("round-trips an answer and preserves unicode in the envelope path", () => {
    const sdp = SDP + "a=x-note:héllo ✓\r\n";
    const packed = packSignal({ kind: "answer", sdp });
    expect(unpackSignal(packed)).toEqual({ kind: "answer", sdp });
  });

  it("rejects garbage and wrong shapes", () => {
    expect(unpackSignal("not a code at all!!!")).toBeNull();
    expect(unpackSignal("")).toBeNull();
    expect(unpackSignal(btoa("plain text, not gzip"))).toBeNull();
    // a room code is not a signal code
    expect(unpackSignal("K7QW2Z")).toBeNull();
  });
});

describe("handoff control messages", () => {
  it("accepts a well-formed meta and file-done", () => {
    const meta = parseControlMessage(
      JSON.stringify({
        t: "meta",
        files: [
          { id: 0, name: "report.pdf", size: 12345, type: "application/pdf" },
          { id: 1, name: "empty.txt", size: 0 },
        ],
      })
    );
    expect(meta?.t).toBe("meta");
    if (meta?.t === "meta") {
      expect(meta.files).toHaveLength(2);
      expect(meta.files[1].type).toBe(""); // missing type is fine
    }
    const done = parseControlMessage(
      JSON.stringify({ t: "file-done", id: 0, digest: "a".repeat(64) })
    );
    expect(done).toEqual({ t: "file-done", id: 0, digest: "a".repeat(64) });
    expect(parseControlMessage(JSON.stringify({ t: "all-done" }))).toEqual({ t: "all-done" });
  });

  it("rejects hostile or broken messages", () => {
    expect(parseControlMessage("not json")).toBeNull();
    expect(parseControlMessage(42)).toBeNull();
    expect(parseControlMessage(JSON.stringify({ t: "nope" }))).toBeNull();
    expect(
      parseControlMessage(JSON.stringify({ t: "file-done", id: 0, digest: "short" }))
    ).toBeNull();
    expect(
      parseControlMessage(
        JSON.stringify({ t: "meta", files: [{ id: 0, name: "x", size: -1 }] })
      )
    ).toBeNull();
    expect(
      parseControlMessage(
        JSON.stringify({ t: "meta", files: [{ id: 0, name: "", size: 0 }] })
      )
    ).toBeNull();
    const tooMany = {
      t: "meta",
      files: Array.from({ length: 65 }, (_, i) => ({ id: i, name: "f", size: 0 })),
    };
    expect(parseControlMessage(JSON.stringify(tooMany))).toBeNull();
  });
});

describe("handoff signaling rooms", () => {
  const T0 = 1_700_000_000_000;

  it("runs the full offer/answer exchange", () => {
    const room = createRoom(T0, () => 0.42);
    expect(room.code).toHaveLength(6);
    expect(getRoom(room.code, T0)?.offer).toBeNull();

    expect(setSignal(room.code, "offer", "v=0\r\noffer", T0)).toBe("ok");
    expect(setSignal(room.code, "offer", "v=0\r\nagain", T0)).toBe("conflict");
    expect(setSignal(room.code.toLowerCase(), "answer", "v=0\r\nanswer", T0)).toBe("ok");

    const after = getRoom(room.code, T0);
    expect(after?.offer).toContain("offer");
    expect(after?.answer).toContain("answer");
  });

  it("expires rooms on the TTL and forgets them", () => {
    const room = createRoom(T0, () => 0.5);
    expect(getRoom(room.code, T0 + ROOM_TTL_MS - 1)).not.toBeNull();
    expect(getRoom(room.code, T0 + ROOM_TTL_MS)).toBeNull();
    expect(setSignal(room.code, "offer", "v=0\r\nlate", T0 + ROOM_TTL_MS)).toBe("missing");
  });

  it("caps signal size and closes on request", () => {
    const room = createRoom(T0, () => 0.6);
    expect(setSignal(room.code, "offer", "v=0" + "x".repeat(MAX_SIGNAL_CHARS), T0)).toBe("too-large");
    expect(roomCount(T0)).toBeGreaterThanOrEqual(1);
    expect(closeRoom(room.code)).toBe(true);
    expect(closeRoom(room.code)).toBe(false);
    expect(getRoom(room.code, T0)).toBeNull();
    expect(getRoom("!!!bad", T0)).toBeNull();
  });
});
