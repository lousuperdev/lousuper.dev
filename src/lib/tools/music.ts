// Music workshop logic — pure, testable pieces for the three rooms:
// THE RADIO (Radio Browser), THE VAULTS (Internet Archive), YOUR SHELF
// (local files + Subsonic/Navidrome servers). Everything here runs in the
// visitor's browser; lousuper.dev's server never sees a stream, a search,
// or a credential.

// ---------------------------------------------------------------------------
// MD5 (RFC 1321), written from the spec. Browsers deliberately omit MD5 from
// WebCrypto, but the Subsonic API's token auth is md5(password + salt), so
// the player carries its own. Verified against the RFC test vectors in tests.

const MD5_SHIFT: number[] = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

// K[i] = floor(abs(sin(i + 1)) * 2^32) — the RFC defines the table this way,
// so generating it beats transcribing 64 hex constants by hand.
const MD5_K: number[] = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296)
);

function leftRotate(x: number, c: number): number {
  return (x << c) | (x >>> (32 - c));
}

export function md5(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLength = bytes.length * 8;
  // Pad: 0x80, zeros until length ≡ 56 (mod 64), then 64-bit LE bit length.
  const paddedLength = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLength);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 4294967296), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const words = new Uint32Array(16);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let j = 0; j < 16; j++) words[j] = view.getUint32(offset + j * 4, true);
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const tmp = d;
      d = c;
      c = b;
      b = (b + leftRotate((a + f + MD5_K[i] + words[g]) | 0, MD5_SHIFT[i])) | 0;
      a = tmp;
    }
    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  let out = "";
  for (const word of [a0, b0, c0, d0]) {
    for (let j = 0; j < 4; j++) {
      out += ((word >>> (j * 8)) & 0xff).toString(16).padStart(2, "0");
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Shared track shape — everything the player bar plays is one of these.

export type TrackSource = "radio" | "archive" | "local" | "server";

export interface PlayTrack {
  id: string;
  title: string;
  artist?: string;
  src: string;
  source: TrackSource;
  /** Live streams (radio) have no duration and no seeking. */
  live?: boolean;
  /** Small print shown in lists: bitrate, format, collection name… */
  detail?: string;
  /** Artwork URL for the lock screen / Media Session, when the source has one. */
  artwork?: string;
}

/** mm:ss (or h:mm:ss) clock for the player bar. */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "–:––";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Wrap-around queue stepping: next past the end lands on the first track. */
export function stepIndex(length: number, current: number, dir: 1 | -1): number {
  if (length <= 0) return -1;
  return (current + dir + length) % length;
}

export function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

// ---------------------------------------------------------------------------
// THE RADIO — Radio Browser (radio-browser.info), the free community-run
// station directory. No key. Mirrors are interchangeable; the player tries
// them in order because any single mirror can be having a day.

export const RADIO_MIRRORS: string[] = [
  "https://de1.api.radio-browser.info",
  "https://de2.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
];

export interface RadioStation {
  uuid: string;
  name: string;
  url: string;
  tags: string[];
  country: string;
  countryCode: string;
  bitrate: number;
  codec: string;
  votes: number;
  favicon?: string;
  homepage?: string;
}

export function parseStations(raw: unknown): RadioStation[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: RadioStation[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const uuid = typeof e.stationuuid === "string" ? e.stationuuid : "";
    const url =
      (typeof e.url_resolved === "string" && e.url_resolved) ||
      (typeof e.url === "string" && e.url) ||
      "";
    if (!uuid || !url || seen.has(uuid)) continue;
    seen.add(uuid);
    out.push({
      uuid,
      name: typeof e.name === "string" && e.name.trim() ? e.name.trim() : "Unnamed station",
      url,
      tags: typeof e.tags === "string" ? e.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      country: typeof e.country === "string" ? e.country : "",
      countryCode: typeof e.countrycode === "string" ? e.countrycode : "",
      bitrate: typeof e.bitrate === "number" ? e.bitrate : 0,
      codec: typeof e.codec === "string" ? e.codec : "",
      votes: typeof e.votes === "number" ? e.votes : 0,
      favicon: typeof e.favicon === "string" && e.favicon ? e.favicon : undefined,
      homepage: typeof e.homepage === "string" && e.homepage ? e.homepage : undefined,
    });
  }
  return out;
}

export function stationToTrack(s: RadioStation): PlayTrack {
  const bits = [s.codec || null, s.bitrate ? `${s.bitrate} kbps` : null, s.country || null]
    .filter(Boolean)
    .join(" · ");
  return {
    id: `radio:${s.uuid}`,
    title: s.name,
    artist: "Live radio",
    src: s.url,
    source: "radio",
    live: true,
    detail: bits || undefined,
    artwork: s.favicon,
  };
}

/** The queue a station tap hands the player: the whole displayed list, in
    display order, so next/previous step between STATIONS. (Playing a lone
    track instead leaves next/prev stepping a one-item queue — they land
    back on the same station and look broken.) */
export function stationsToQueue(stations: RadioStation[]): PlayTrack[] {
  return stations.map(stationToTrack);
}

/** Whether the player bar may offer seeking: a finite track with a known
    duration. Live streams are never seekable — there is no "back" on live
    radio, only rejoining the live edge. */
export function canSeek(track: PlayTrack | null, duration: number): boolean {
  return track !== null && !track.live && Number.isFinite(duration) && duration > 0;
}

// ---------------------------------------------------------------------------
// THE VAULTS — Internet Archive (archive.org). advancedsearch finds audio
// items; the metadata endpoint lists their files; playback streams from
// archive.org/download, which the Archive explicitly permits.

export interface ArchiveItem {
  identifier: string;
  title: string;
  creator?: string;
  downloads?: number;
}

export function parseArchiveSearch(raw: unknown): ArchiveItem[] {
  const docs = (raw as { response?: { docs?: unknown } } | null)?.response?.docs;
  if (!Array.isArray(docs)) return [];
  const out: ArchiveItem[] = [];
  for (const entry of docs) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.identifier !== "string" || !e.identifier) continue;
    const creatorRaw = e.creator;
    out.push({
      identifier: e.identifier,
      title: typeof e.title === "string" && e.title.trim() ? e.title.trim() : e.identifier,
      creator: Array.isArray(creatorRaw)
        ? creatorRaw.filter((c): c is string => typeof c === "string").join(", ") || undefined
        : typeof creatorRaw === "string"
          ? creatorRaw
          : undefined,
      downloads: typeof e.downloads === "number" ? e.downloads : undefined,
    });
  }
  return out;
}

export function archiveStreamUrl(identifier: string, fileName: string): string {
  return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(fileName)}`;
}

const PLAYABLE_FORMAT = /mp3|ogg|flac/i;

/** Pull the playable audio files out of an Archive metadata response. */
export function archivePlayableTracks(raw: unknown, item: ArchiveItem): PlayTrack[] {
  const files = (raw as { files?: unknown } | null)?.files;
  if (!Array.isArray(files)) return [];
  type Row = { track: PlayTrack; trackNo: number; name: string };
  const rows: Row[] = [];
  for (const entry of files) {
    if (typeof entry !== "object" || entry === null) continue;
    const f = entry as Record<string, unknown>;
    const name = typeof f.name === "string" ? f.name : "";
    const format = typeof f.format === "string" ? f.format : "";
    if (!name || !PLAYABLE_FORMAT.test(format)) continue;
    if (f.source === "metadata") continue;
    const trackNo = typeof f.track === "number" ? f.track : Number.parseInt(String(f.track ?? ""), 10) || 999;
    rows.push({
      trackNo,
      name,
      track: {
        id: `archive:${item.identifier}:${name}`,
        title: typeof f.title === "string" && f.title.trim() ? f.title.trim() : name.replace(/\.[^.]+$/, ""),
        artist: item.creator ?? item.title,
        src: archiveStreamUrl(item.identifier, name),
        source: "archive",
        detail: format,
        // The Archive serves a thumbnail for every item at this stable URL.
        artwork: `https://archive.org/services/img/${item.identifier}`,
      },
    });
  }
  rows.sort((a, b) => a.trackNo - b.trackNo || a.name.localeCompare(b.name));
  return rows.map((r) => r.track);
}

// ---------------------------------------------------------------------------
// Playlists (Vaults) — plain data, stored in localStorage by the component.

export interface MusicPlaylist {
  id: string;
  name: string;
  tracks: PlayTrack[];
}

export function addToPlaylist(playlist: MusicPlaylist, track: PlayTrack): MusicPlaylist {
  if (playlist.tracks.some((t) => t.id === track.id)) return playlist;
  return { ...playlist, tracks: [...playlist.tracks, track] };
}

export function removeFromPlaylist(playlist: MusicPlaylist, trackId: string): MusicPlaylist {
  return { ...playlist, tracks: playlist.tracks.filter((t) => t.id !== trackId) };
}

// ---------------------------------------------------------------------------
// YOUR SHELF — Subsonic API (Navidrome and compatible servers).
// Token auth per the spec: the client sends u=<user>, s=<salt>,
// t=md5(password + salt). The plain password itself is never sent.

export interface SubsonicCreds {
  base: string;
  user: string;
  password: string;
}

export const SUBSONIC_API_VERSION = "1.16.1";
export const SUBSONIC_CLIENT = "lousuper.dev";

export function normalizeServerUrl(input: string): string {
  let url = input.trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, "");
}

export function subsonicParams(creds: SubsonicCreds, salt: string): Record<string, string> {
  return {
    u: creds.user,
    t: md5(creds.password + salt),
    s: salt,
    v: SUBSONIC_API_VERSION,
    c: SUBSONIC_CLIENT,
    f: "json",
  };
}

export function subsonicUrl(
  creds: SubsonicCreds,
  endpoint: string,
  extra: Record<string, string> = {},
  salt: string
): string {
  const params = new URLSearchParams({ ...subsonicParams(creds, salt), ...extra });
  return `${creds.base}/rest/${endpoint}?${params.toString()}`;
}

/** Unwrap the {"subsonic-response": …} envelope; throws the server's own
    error message when the server reports a failure. */
export function unwrapSubsonic(raw: unknown): Record<string, unknown> {
  const body = (raw as { "subsonic-response"?: unknown } | null)?.["subsonic-response"];
  if (typeof body !== "object" || body === null) {
    throw new Error("That server answered, but not in Subsonic — check the address (it should be the server root, e.g. https://music.example.com).");
  }
  const b = body as Record<string, unknown>;
  if (b.status === "failed") {
    const err = (b.error ?? {}) as Record<string, unknown>;
    throw new Error(typeof err.message === "string" ? err.message : "The server refused the sign-in.");
  }
  return b;
}

export interface SubsonicArtist {
  id: string;
  name: string;
  albumCount?: number;
}

export function parseArtists(raw: unknown): SubsonicArtist[] {
  const artists = (raw as { artists?: { index?: unknown } } | null)?.artists;
  const indexes = (artists as { index?: unknown[] } | undefined)?.index;
  if (!Array.isArray(indexes)) return [];
  const out: SubsonicArtist[] = [];
  for (const idx of indexes) {
    const list = (idx as { artist?: unknown })?.artist;
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      const a = entry as Record<string, unknown>;
      if (typeof a.id === "string" && typeof a.name === "string") {
        out.push({ id: a.id, name: a.name, albumCount: typeof a.albumCount === "number" ? a.albumCount : undefined });
      }
    }
  }
  return out;
}

export interface SubsonicAlbum {
  id: string;
  title: string;
  artist?: string;
  songCount?: number;
  coverArt?: string;
}

function albumFromEntry(entry: unknown): SubsonicAlbum | null {
  if (typeof entry !== "object" || entry === null) return null;
  const a = entry as Record<string, unknown>;
  if (typeof a.id !== "string") return null;
  return {
    id: a.id,
    title: typeof a.title === "string" ? a.title : typeof a.name === "string" ? a.name : "Untitled album",
    artist: typeof a.artist === "string" ? a.artist : undefined,
    songCount: typeof a.songCount === "number" ? a.songCount : undefined,
    coverArt: typeof a.coverArt === "string" ? a.coverArt : undefined,
  };
}

export function parseAlbums(raw: unknown): SubsonicAlbum[] {
  const body = raw as Record<string, unknown> | null;
  const albumList = (body?.albumList2 as { album?: unknown } | undefined)?.album;
  const artistAlbums = (body?.artist as { album?: unknown } | undefined)?.album;
  const list = Array.isArray(albumList) ? albumList : Array.isArray(artistAlbums) ? artistAlbums : [];
  return list.map(albumFromEntry).filter((a): a is SubsonicAlbum => a !== null);
}

export interface SubsonicPlaylist {
  id: string;
  name: string;
  songCount?: number;
}

/** Parse songs from a getAlbum or getPlaylist response into player tracks.
    streamUrlFor builds the (authenticated) stream URL for a song id;
    coverUrlFor optionally does the same for a song's cover art id. */
export function parseSongs(
  raw: unknown,
  streamUrlFor: (songId: string) => string,
  coverUrlFor?: (coverArtId: string) => string
): PlayTrack[] {
  const body = raw as Record<string, unknown> | null;
  const albumSongs = (body?.album as { song?: unknown } | undefined)?.song;
  const playlistSongs = (body?.playlist as { entry?: unknown } | undefined)?.entry;
  const list = Array.isArray(albumSongs) ? albumSongs : Array.isArray(playlistSongs) ? playlistSongs : [];
  const out: PlayTrack[] = [];
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) continue;
    const s = entry as Record<string, unknown>;
    if (typeof s.id !== "string") continue;
    const bits = [
      typeof s.suffix === "string" ? s.suffix.toUpperCase() : null,
      typeof s.bitRate === "number" ? `${s.bitRate} kbps` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    out.push({
      id: `server:${s.id}`,
      title: typeof s.title === "string" ? s.title : "Untitled track",
      artist: typeof s.artist === "string" ? s.artist : undefined,
      src: streamUrlFor(s.id),
      source: "server",
      detail: bits || undefined,
      artwork:
        coverUrlFor && typeof s.coverArt === "string" ? coverUrlFor(s.coverArt) : undefined,
    });
  }
  return out;
}

export function parsePlaylists(raw: unknown): SubsonicPlaylist[] {
  const list = (raw as { playlists?: { playlist?: unknown } } | null)?.playlists?.playlist;
  if (!Array.isArray(list)) return [];
  const out: SubsonicPlaylist[] = [];
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) continue;
    const p = entry as Record<string, unknown>;
    if (typeof p.id === "string" && typeof p.name === "string") {
      out.push({ id: p.id, name: p.name, songCount: typeof p.songCount === "number" ? p.songCount : undefined });
    }
  }
  return out;
}
