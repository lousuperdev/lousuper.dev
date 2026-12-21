"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { player } from "@/lib/player";
import { canSeek, formatClock } from "@/lib/tools/music";

const SOURCE_LABEL: Record<string, string> = {
  radio: "Radio",
  archive: "The Vaults",
  local: "Your Shelf",
  server: "Your Server",
};

export function usePlayer() {
  return useSyncExternalStore(player.subscribe, player.getSnapshot, player.getServerSnapshot);
}

/**
 * The persistent player bar for the Music workshop. Rendered on every Music
 * tool page; the engine behind it lives outside React, so the music keeps
 * playing while the visitor moves between the workshop's tools.
 */
export function MusicPlayerBar() {
  const state = usePlayer();
  const track = player.current();
  const timeRef = useRef(0);
  useEffect(() => {
    timeRef.current = state.currentTime;
  }, [state.currentTime]);

  // "Re-sync to live" feedback: the tap gets a visible confirmation that
  // fades after a couple of seconds, so the control never feels dead.
  const [resyncedAt, setResyncedAt] = useState(0);
  useEffect(() => {
    if (!resyncedAt) return;
    const t = setTimeout(() => setResyncedAt(0), 2600);
    return () => clearTimeout(t);
  }, [resyncedAt]);

  // Media Session: this is what makes web audio a real music app — the lock
  // screen, headphone buttons, and car controls show the track and drive
  // the player while the tab sits in the background.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (!track) {
      ms.metadata = null;
      ms.playbackState = "none";
      return;
    }
    ms.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist ?? "",
      album: SOURCE_LABEL[track.source] ?? "Music",
      artwork: [
        track.artwork
          ? { src: track.artwork, sizes: "512x512" }
          : { src: "/music-artwork.svg", sizes: "512x512", type: "image/svg+xml" },
      ],
    });
    ms.playbackState = state.playing ? "playing" : "paused";
    ms.setActionHandler("play", () => player.toggle());
    ms.setActionHandler("pause", () => player.toggle());
    ms.setActionHandler("previoustrack", () => player.prev());
    ms.setActionHandler("nexttrack", () => player.next());
    if (track.live) {
      // A live stream has no timeline: unregister the seek actions so the
      // OS doesn't offer a scrubber that can only ever lie.
      ms.setActionHandler("seekto", null);
      ms.setActionHandler("seekbackward", null);
      ms.setActionHandler("seekforward", null);
    } else {
      ms.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") player.seek(details.seekTime);
      });
      ms.setActionHandler("seekbackward", (details) => {
        player.seek(Math.max(0, timeRef.current - (details.seekOffset ?? 10)));
      });
      ms.setActionHandler("seekforward", (details) => {
        player.seek(timeRef.current + (details.seekOffset ?? 10));
      });
    }
    ms.setActionHandler("stop", () => player.stop());
  }, [track, state.playing]);

  // Keep the lock-screen scrubber honest as playback advances.
  const wholeSecond = Math.floor(state.currentTime);
  useEffect(() => {
    if (!("mediaSession" in navigator) || !track) return;
    if (!Number.isFinite(state.duration) || state.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: state.duration,
        playbackRate: 1,
        position: Math.min(wholeSecond, state.duration),
      });
    } catch {
      // Some browsers reject position state for live/odd streams — cosmetic only.
    }
  }, [track, wholeSecond, state.duration]);

  if (!track) return null;
  const seekable = canSeek(track, state.duration);

  return (
    <>
      {/* Spacer so the fixed bar never covers page content. */}
      <div aria-hidden className="h-24" />
      <div
        role="region"
        aria-label="Music player"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-fuchsia-400/30 bg-void/95 shadow-[0_-8px_40px_-12px_rgba(232,121,249,0.45)] backdrop-blur"
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate font-display text-sm font-semibold text-white">
              {track.title}
              <span className="ml-2 rounded-full bg-fuchsia-400/15 px-2 py-0.5 text-[11px] font-medium text-fuchsia-300">
                {SOURCE_LABEL[track.source] ?? track.source}
              </span>
              {track.live && (
                <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300">LIVE</span>
              )}
            </p>
            <p className="truncate text-xs text-zinc-400">
              {track.artist ?? ""}
              {track.detail ? ` · ${track.detail}` : ""}
            </p>
            {state.buffering && !state.error && (
              <p className="mt-0.5 text-xs text-fuchsia-300">Connecting…</p>
            )}
            {state.error && <p className="mt-0.5 text-xs text-red-300">{state.error}</p>}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => player.prev()}
              aria-label="Previous track"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-pane2 text-zinc-200 transition hover:bg-pane3"
            >
              ⏮
            </button>
            <button
              type="button"
              onClick={() => player.toggle()}
              aria-label={state.buffering ? "Connecting" : state.playing ? "Pause" : "Play"}
              className={`flex h-11 w-11 items-center justify-center rounded-full bg-fuchsia-400 text-lg font-bold text-void shadow-[0_0_18px_-4px_rgba(232,121,249,0.8)] transition hover:bg-fuchsia-300 ${state.buffering ? "animate-pulse" : ""}`}
            >
              {state.playing ? "⏸" : "▶"}
            </button>
            <button
              type="button"
              onClick={() => player.next()}
              aria-label="Next track"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-pane2 text-zinc-200 transition hover:bg-pane3"
            >
              ⏭
            </button>
          </div>

          <div className="flex min-w-40 flex-1 basis-56 items-center gap-2">
            <span className="w-10 text-right font-mono text-xs text-zinc-400">
              {track.live ? "Live" : formatClock(state.currentTime)}
            </span>
            {track.live ? (
              // A live stream has nothing to seek along — the honest control
              // is rejoining the live edge, which reloads the stream at "now".
              <button
                type="button"
                onClick={() => {
                  player.resync();
                  setResyncedAt(Date.now());
                }}
                aria-label="Re-sync to the live edge"
                className="flex items-center gap-1.5 rounded-full border border-line bg-pane2 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-zinc-200 transition hover:bg-pane3"
              >
                <span aria-hidden>⟳</span>
                {resyncedAt ? "Back at the live edge ✓" : "Re-sync to live"}
              </button>
            ) : (
              <input
                type="range"
                min={0}
                max={seekable ? state.duration : 1}
                step={1}
                value={seekable ? Math.min(state.currentTime, state.duration) : 0}
                disabled={!seekable}
                onChange={(e) => player.seek(Number(e.target.value))}
                aria-label="Seek"
                className="w-full accent-fuchsia-400 disabled:opacity-30"
              />
            )}
            <span className="w-10 font-mono text-xs text-zinc-400">{track.live ? "" : formatClock(state.duration)}</span>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <span aria-hidden className="text-xs text-zinc-500">Vol</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.volume}
              onChange={(e) => player.setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-20 accent-fuchsia-400"
            />
          </div>

          <button
            type="button"
            onClick={() => player.stop()}
            aria-label="Stop and close the player"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-pane2 text-sm text-zinc-300 transition hover:bg-pane3"
          >
            ✕
          </button>
        </div>
        <p className="mx-auto max-w-5xl px-4 pb-2.5 text-[11px] leading-relaxed text-zinc-500">
          Background play is on: this keeps playing with your screen off, and your lock screen and headphone buttons
          drive it. Fully close this tab and the music stops — that&apos;s a web rule, not a bug. Install
          lousuper.dev to your home screen and it behaves even more like an app.
        </p>
      </div>
    </>
  );
}
