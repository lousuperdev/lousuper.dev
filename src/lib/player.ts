// The Music workshop's player engine. One <audio> element and one queue,
// held in module scope on purpose: React pages come and go as the visitor
// browses the workshop's tools, but the engine (and the music) stays.
// State is an immutable snapshot so React can bind with useSyncExternalStore.

import { stepIndex, type PlayTrack } from "@/lib/tools/music";

export interface PlayerState {
  queue: PlayTrack[];
  index: number;
  playing: boolean;
  /** True while the element is waiting on the network (connecting, or a
      stream that has stalled). The element does NOT fire "pause" when a
      stream stalls, so without this the bar would keep claiming "playing"
      over dead air. */
  buffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  error: string | null;
}

const IDLE: PlayerState = {
  queue: [],
  index: -1,
  playing: false,
  buffering: false,
  currentTime: 0,
  duration: 0,
  volume: 0.9,
  error: null,
};

class PlayerEngine {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<() => void>();
  private snapshot: PlayerState = IDLE;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    if (!this.audio) {
      const audio = new Audio();
      audio.preload = "auto";
      audio.volume = this.snapshot.volume;
      audio.addEventListener("play", () => this.set({ playing: true, error: null }));
      // "playing" fires when audio is actually rendering — including when a
      // stalled stream recovers — so it, not "play", clears buffering.
      audio.addEventListener("playing", () => this.set({ playing: true, buffering: false, error: null }));
      // A stalled stream fires "waiting", never "pause": surface it so the
      // bar stops showing a confident pause glyph over dead air.
      audio.addEventListener("waiting", () => this.set({ buffering: true }));
      audio.addEventListener("pause", () => this.set({ playing: false }));
      audio.addEventListener("timeupdate", () => this.set({ currentTime: audio.currentTime }));
      audio.addEventListener("loadedmetadata", () =>
        this.set({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 })
      );
      audio.addEventListener("ended", () => this.next());
      audio.addEventListener("error", () => {
        if (!audio.src) return;
        this.set({
          playing: false,
          buffering: false,
          error:
            "That stream went quiet — the station or file may be offline, or it refused the connection. Try another one.",
        });
      });
      this.audio = audio;
    }
    return this.audio;
  }

  private set(patch: Partial<PlayerState>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const cb of this.listeners) cb();
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  getSnapshot = (): PlayerState => this.snapshot;

  getServerSnapshot = (): PlayerState => IDLE;

  current(): PlayTrack | null {
    const { queue, index } = this.snapshot;
    return index >= 0 && index < queue.length ? queue[index] : null;
  }

  playQueue(queue: PlayTrack[], index = 0) {
    const audio = this.ensureAudio();
    if (!audio || queue.length === 0) return;
    const track = queue[Math.max(0, Math.min(index, queue.length - 1))];
    this.set({ queue, index: queue.indexOf(track), currentTime: 0, duration: 0, error: null, buffering: true });
    audio.src = track.src;
    void audio.play().catch(() => {
      this.set({
        playing: false,
        buffering: false,
        error: "The browser blocked or refused playback of that stream. Try another one.",
      });
    });
  }

  playTrack(track: PlayTrack) {
    this.playQueue([track], 0);
  }

  toggle() {
    const audio = this.ensureAudio();
    if (!audio || !this.current()) return;
    if (audio.paused) {
      void audio.play().catch(() => this.set({ playing: false, buffering: false }));
    } else {
      audio.pause();
    }
  }

  /** Rejoin the live edge. A live stream can't seek, but reloading its URL
      drops the held buffer (and any stall) and reconnects at "now" — the
      one transport action that means anything for radio. */
  resync() {
    const audio = this.ensureAudio();
    const track = this.current();
    if (!audio || !track) return;
    this.set({ buffering: true, error: null, currentTime: 0, duration: 0 });
    audio.src = track.src;
    audio.load();
    void audio.play().catch(() => {
      this.set({
        playing: false,
        buffering: false,
        error: "The browser blocked or refused playback of that stream. Try another one.",
      });
    });
  }

  next() {
    const { queue, index } = this.snapshot;
    if (queue.length === 0) return;
    this.playQueue(queue, stepIndex(queue.length, index, 1));
  }

  prev() {
    const audio = this.ensureAudio();
    const { queue, index, currentTime } = this.snapshot;
    if (!audio || queue.length === 0) return;
    // Past the first few seconds, "previous" means "start this one over" —
    // the behavior every music player taught us to expect. Live streams are
    // exempt: their clock runs forever, so the restart shortcut would fire
    // permanently and "previous station" could never be reached.
    if (!this.current()?.live && currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    this.playQueue(queue, stepIndex(queue.length, index, -1));
  }

  seek(seconds: number) {
    const audio = this.ensureAudio();
    if (!audio) return;
    audio.currentTime = Math.max(0, seconds);
    this.set({ currentTime: audio.currentTime });
  }

  setVolume(volume: number) {
    const audio = this.ensureAudio();
    const v = Math.max(0, Math.min(1, volume));
    if (audio) audio.volume = v;
    this.set({ volume: v });
  }

  stop() {
    const audio = this.ensureAudio();
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    this.set({ queue: [], index: -1, playing: false, buffering: false, currentTime: 0, duration: 0, error: null });
  }
}

export const player = new PlayerEngine();
