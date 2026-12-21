import { describe, it, expect } from "vitest";
import {
  md5,
  formatClock,
  stepIndex,
  toggleId,
  parseStations,
  stationToTrack,
  stationsToQueue,
  canSeek,
  parseArchiveSearch,
  archivePlayableTracks,
  archiveStreamUrl,
  addToPlaylist,
  removeFromPlaylist,
  normalizeServerUrl,
  subsonicParams,
  subsonicUrl,
  unwrapSubsonic,
  parseArtists,
  parseAlbums,
  parseSongs,
  parsePlaylists,
  type MusicPlaylist,
  type PlayTrack,
  type SubsonicCreds,
} from "@/lib/tools/music";

describe("md5 (RFC 1321 vectors + the Subsonic token recipe)", () => {
  it("matches the RFC test suite", () => {
    expect(md5("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5("a")).toBe("0cc175b9c0f1b6a831c399e269772661");
    expect(md5("abc")).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(md5("message digest")).toBe("f96b697d7cb7938d525a2f31aaf161d0");
    expect(md5("abcdefghijklmnopqrstuvwxyz")).toBe("c3fcd3d76192e4007dfb496cca67e13b");
    expect(md5("The quick brown fox jumps over the lazy dog")).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(md5("12345678901234567890123456789012345678901234567890123456789012345678901234567890")).toBe(
      "57edf4a22be3c955ac49da2e2107b67a"
    );
  });
  it("hashes password + salt exactly as Subsonic expects", () => {
    // Cross-checked against the system md5sum: md5("password" + "salt123").
    expect(md5("password" + "salt123")).toBe("153ef369bd2a6ca3ecde0dd486b1aed9");
  });
  it("handles multi-block and non-ASCII input deterministically", () => {
    const long = "lousuper.dev ".repeat(40);
    expect(md5(long)).toBe(md5(long));
    expect(md5(long)).toMatch(/^[0-9a-f]{32}$/);
    expect(md5("héllo ✓")).toMatch(/^[0-9a-f]{32}$/);
    expect(md5("héllo ✓")).not.toBe(md5("hello"));
  });
});

describe("player helpers", () => {
  it("formats clocks", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(3599)).toBe("59:59");
    expect(formatClock(3661)).toBe("1:01:01");
    expect(formatClock(Number.NaN)).toBe("–:––");
    expect(formatClock(Infinity)).toBe("–:––");
  });
  it("steps the queue with wrap-around", () => {
    expect(stepIndex(3, 0, 1)).toBe(1);
    expect(stepIndex(3, 2, 1)).toBe(0);
    expect(stepIndex(3, 0, -1)).toBe(2);
    expect(stepIndex(0, 0, 1)).toBe(-1);
  });
  it("toggles ids in and out", () => {
    expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("radio browser parsing", () => {
  const raw = [
    {
      stationuuid: "u1",
      name: "  Drone Zone  ",
      url: "http://example.com/raw",
      url_resolved: "https://example.com/resolved.aac",
      tags: "ambient, drone,, chill",
      country: "United States",
      countrycode: "US",
      bitrate: 128,
      codec: "AAC+",
      votes: 42,
      favicon: "",
      homepage: "https://example.com",
    },
    { stationuuid: "u1", name: "Duplicate", url_resolved: "https://dup.example.com" },
    { stationuuid: "u2", name: "No resolved", url: "https://fallback.example.com/mp3", url_resolved: "", tags: "", country: "", countrycode: "", bitrate: 0, codec: "MP3", votes: 1 },
    { stationuuid: "u3", name: "Broken — no URL at all" },
    "garbage",
    null,
  ];
  it("normalizes, prefers url_resolved, dedupes, drops the broken", () => {
    const stations = parseStations(raw);
    expect(stations).toHaveLength(2);
    expect(stations[0].name).toBe("Drone Zone");
    expect(stations[0].url).toBe("https://example.com/resolved.aac");
    expect(stations[0].tags).toEqual(["ambient", "drone", "chill"]);
    expect(stations[0].favicon).toBeUndefined();
    expect(stations[1].url).toBe("https://fallback.example.com/mp3");
  });
  it("rejects non-arrays", () => {
    expect(parseStations({ nope: true })).toEqual([]);
    expect(parseStations(null)).toEqual([]);
  });
  it("turns a station into a live track", () => {
    const t = stationToTrack(parseStations(raw)[0]);
    expect(t.live).toBe(true);
    expect(t.source).toBe("radio");
    expect(t.detail).toContain("128 kbps");
  });
  it("carries the station favicon as lock-screen artwork when present", () => {
    const withIcon = parseStations([{ stationuuid: "u9", name: "Icon FM", url_resolved: "https://x.example/s", favicon: "https://x.example/f.png" }]);
    expect(stationToTrack(withIcon[0]).artwork).toBe("https://x.example/f.png");
    expect(stationToTrack(parseStations(raw)[0]).artwork).toBeUndefined();
  });
});

describe("radio queue — the player bar steps between stations", () => {
  const list = parseStations([
    { stationuuid: "a", name: "Alpha", url_resolved: "https://a.example/stream" },
    { stationuuid: "b", name: "Beta", url_resolved: "https://b.example/stream" },
    { stationuuid: "c", name: "Gamma", url_resolved: "https://c.example/stream" },
  ]);
  it("builds the queue from the displayed list, in display order, all live", () => {
    const queue = stationsToQueue(list);
    expect(queue.map((t) => t.id)).toEqual(["radio:a", "radio:b", "radio:c"]);
    expect(queue.map((t) => t.src)).toEqual(list.map((s) => s.url));
    expect(queue.every((t) => t.live === true && t.source === "radio")).toBe(true);
    expect(stationsToQueue([])).toEqual([]);
  });
  it("next from station i plays station i+1 — never the same station again", () => {
    const queue = stationsToQueue(list);
    // This is exactly the step the engine's next() performs.
    expect(queue[stepIndex(queue.length, 0, 1)].id).toBe("radio:b");
    expect(queue[stepIndex(queue.length, 1, 1)].id).toBe("radio:c");
    // The old bug in miniature: a one-item queue steps back onto itself.
    expect(stepIndex(1, 0, 1)).toBe(0);
  });
  it("prev from station i plays station i-1", () => {
    const queue = stationsToQueue(list);
    expect(queue[stepIndex(queue.length, 2, -1)].id).toBe("radio:b");
    expect(queue[stepIndex(queue.length, 1, -1)].id).toBe("radio:a");
  });
  it("wraps at both ends — the engine's standing queue semantics", () => {
    const queue = stationsToQueue(list);
    expect(queue[stepIndex(queue.length, 2, 1)].id).toBe("radio:a");
    expect(queue[stepIndex(queue.length, 0, -1)].id).toBe("radio:c");
  });
});

describe("seekability — live streams are never seekable", () => {
  const live: PlayTrack = { id: "radio:a", title: "Alpha", src: "https://a.example/s", source: "radio", live: true };
  const finite: PlayTrack = { id: "archive:x:1.mp3", title: "One", src: "https://example.com/1.mp3", source: "archive" };
  it("refuses live tracks no matter what the clock says", () => {
    expect(canSeek(live, 0)).toBe(false);
    expect(canSeek(live, 3600)).toBe(false);
    expect(canSeek(live, Infinity)).toBe(false);
  });
  it("allows finite tracks once a real duration is known", () => {
    expect(canSeek(finite, 187)).toBe(true);
    expect(canSeek(finite, 0)).toBe(false);
    expect(canSeek(finite, Number.NaN)).toBe(false);
    expect(canSeek(finite, Infinity)).toBe(false);
  });
  it("handles no track at all", () => {
    expect(canSeek(null, 100)).toBe(false);
  });
});

describe("internet archive parsing", () => {
  it("parses search docs, joining multi-creators", () => {
    const items = parseArchiveSearch({
      response: {
        docs: [
          { identifier: "show1", title: "Live at the Club", creator: ["A", "B"], downloads: 10 },
          { identifier: "show2", title: "", creator: "Solo" },
          { title: "no identifier" },
        ],
      },
    });
    expect(items).toHaveLength(2);
    expect(items[0].creator).toBe("A, B");
    expect(items[1].title).toBe("show2");
    expect(parseArchiveSearch(null)).toEqual([]);
  });
  it("builds stream urls with encoding", () => {
    expect(archiveStreamUrl("my item", "01 song one.mp3")).toBe(
      "https://archive.org/download/my%20item/01%20song%20one.mp3"
    );
  });
  it("keeps only playable audio files, in track order", () => {
    const item = { identifier: "album1", title: "The Album", creator: "The Band" };
    const tracks = archivePlayableTracks(
      {
        files: [
          { name: "album1_files.xml", format: "Metadata", source: "original" },
          { name: "cover.jpg", format: "JPEG", source: "derivative" },
          { name: "02-second.mp3", format: "VBR MP3", title: "Second Song", track: 2, source: "original" },
          { name: "01-first.mp3", format: "VBR MP3", title: "First Song", track: 1, source: "original" },
          { name: "notes.txt", format: "Text", source: "original" },
          { name: "full.flac", format: "FLAC", source: "original" },
        ],
      },
      item
    );
    expect(tracks.map((t) => t.title)).toEqual(["First Song", "Second Song", "full"]);
    expect(tracks[0].src).toBe("https://archive.org/download/album1/01-first.mp3");
    expect(tracks[0].artist).toBe("The Band");
    expect(tracks[0].artwork).toBe("https://archive.org/services/img/album1");
    expect(tracks.every((t) => t.source === "archive")).toBe(true);
    expect(archivePlayableTracks(null, item)).toEqual([]);
  });
});

describe("playlists", () => {
  const track: PlayTrack = { id: "archive:x:1.mp3", title: "One", src: "https://example.com/1.mp3", source: "archive" };
  it("adds without duplicating, removes by id", () => {
    const pl: MusicPlaylist = { id: "p1", name: "Mix", tracks: [] };
    const once = addToPlaylist(pl, track);
    expect(once.tracks).toHaveLength(1);
    expect(addToPlaylist(once, track).tracks).toHaveLength(1);
    expect(removeFromPlaylist(once, track.id).tracks).toHaveLength(0);
    expect(removeFromPlaylist(once, "nope").tracks).toHaveLength(1);
    // originals are not mutated
    expect(pl.tracks).toHaveLength(0);
  });
});

describe("subsonic client", () => {
  const creds: SubsonicCreds = { base: "https://music.example.com", user: "lou", password: "password" };
  it("normalizes server urls", () => {
    expect(normalizeServerUrl("music.example.com/")).toBe("https://music.example.com");
    expect(normalizeServerUrl(" http://pi.local:4533/// ")).toBe("http://pi.local:4533");
    expect(normalizeServerUrl("")).toBe("");
  });
  it("builds token auth — md5(password + salt), never the plain password", () => {
    const params = subsonicParams(creds, "salt123");
    expect(params.t).toBe("153ef369bd2a6ca3ecde0dd486b1aed9");
    expect(params.s).toBe("salt123");
    expect(params.u).toBe("lou");
    expect(params.f).toBe("json");
    const url = subsonicUrl(creds, "ping", {}, "salt123");
    expect(url.startsWith("https://music.example.com/rest/ping?")).toBe(true);
    expect(url).not.toContain("password");
    const stream = subsonicUrl(creds, "stream", { id: "s1" }, "salt123");
    expect(stream).toContain("id=s1");
  });
  it("unwraps the envelope and surfaces server errors", () => {
    expect(unwrapSubsonic({ "subsonic-response": { status: "ok", version: "1.16.1" } }).status).toBe("ok");
    expect(() =>
      unwrapSubsonic({ "subsonic-response": { status: "failed", error: { code: 40, message: "Wrong username or password" } } })
    ).toThrow("Wrong username or password");
    expect(() => unwrapSubsonic({ html: true })).toThrow(/not in Subsonic/);
  });
  it("flattens the artist index", () => {
    const artists = parseArtists({
      artists: {
        index: [
          { name: "A", artist: [{ id: "1", name: "ABBA", albumCount: 8 }] },
          { name: "B", artist: [{ id: "2", name: "Beatles", albumCount: 13 }, { id: "3", name: "Blur" }] },
          { name: "Empty" },
        ],
      },
    });
    expect(artists.map((a) => a.name)).toEqual(["ABBA", "Beatles", "Blur"]);
    expect(artists[0].albumCount).toBe(8);
  });
  it("parses albums from both getAlbumList2 and getArtist shapes", () => {
    const fromList = parseAlbums({ albumList2: { album: [{ id: "a1", title: "Gold", artist: "ABBA", songCount: 12, coverArt: "al-a1" }] } });
    expect(fromList).toEqual([{ id: "a1", title: "Gold", artist: "ABBA", songCount: 12, coverArt: "al-a1" }]);
    const fromArtist = parseAlbums({ artist: { id: "1", name: "ABBA", album: [{ id: "a2", name: "Waterloo" }] } });
    expect(fromArtist[0].title).toBe("Waterloo");
    expect(parseAlbums({})).toEqual([]);
  });
  it("parses songs from albums and playlists into stream tracks", () => {
    const urlFor = (id: string) => `https://music.example.com/rest/stream?id=${id}`;
    const fromAlbum = parseSongs(
      { album: { id: "a1", song: [{ id: "s1", title: "Waterloo", artist: "ABBA", suffix: "mp3", bitRate: 320 }] } },
      urlFor
    );
    expect(fromAlbum).toHaveLength(1);
    expect(fromAlbum[0].src).toBe("https://music.example.com/rest/stream?id=s1");
    expect(fromAlbum[0].detail).toBe("MP3 · 320 kbps");
    const fromPlaylist = parseSongs({ playlist: { entry: [{ id: "s9", title: "Nine" }] } }, urlFor);
    expect(fromPlaylist[0].id).toBe("server:s9");
  });
  it("attaches cover artwork when a cover builder is provided", () => {
    const urlFor = (id: string) => `https://music.example.com/rest/stream?id=${id}`;
    const coverFor = (id: string) => `https://music.example.com/rest/getCoverArt?id=${id}`;
    const songs = parseSongs(
      { album: { song: [{ id: "s1", title: "With Art", coverArt: "al-1" }, { id: "s2", title: "No Art" }] } },
      urlFor,
      coverFor
    );
    expect(songs[0].artwork).toBe("https://music.example.com/rest/getCoverArt?id=al-1");
    expect(songs[1].artwork).toBeUndefined();
  });
  it("parses the playlist list", () => {
    expect(parsePlaylists({ playlists: { playlist: [{ id: "p1", name: "Road", songCount: 7 }] } })).toEqual([
      { id: "p1", name: "Road", songCount: 7 },
    ]);
    expect(parsePlaylists({ playlists: {} })).toEqual([]);
  });
});
