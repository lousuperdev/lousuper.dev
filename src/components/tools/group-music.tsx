"use client";

import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorBox, Field, inputClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import { player } from "@/lib/player";
import { usePlayer } from "@/components/MusicPlayer";
import {
  RADIO_MIRRORS,
  addToPlaylist,
  archivePlayableTracks,
  normalizeServerUrl,
  parseAlbums,
  parseArchiveSearch,
  parseArtists,
  parsePlaylists,
  parseSongs,
  parseStations,
  removeFromPlaylist,
  stationToTrack,
  stationsToQueue,
  subsonicUrl,
  toggleId,
  unwrapSubsonic,
  type ArchiveItem,
  type MusicPlaylist,
  type PlayTrack,
  type RadioStation,
  type SubsonicAlbum,
  type SubsonicCreds,
} from "@/lib/tools/music";

const EMPTY_STATIONS: RadioStation[] = [];
const EMPTY_PLAYLISTS: MusicPlaylist[] = [];
const EMPTY_STRINGS: string[] = [];

const RADIO_FAV_KEY = "lousuper.dev:radio-favorites";
const VAULT_PLAYLISTS_KEY = "lousuper.dev:vault-playlists";
const SHELF_FAV_KEY = "lousuper.dev:shelf-favorites";
const SERVER_KEY = "lousuper.dev:subsonic-server";

function makeSalt(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function useCurrentTrackId(): string | undefined {
  const state = usePlayer();
  return state.index >= 0 ? state.queue[state.index]?.id : undefined;
}

function PlayGlyph({ active }: { active: boolean }) {
  return <span aria-hidden>{active ? "⏸" : "▶"}</span>;
}

// ------------------------------------------------------------------ THE RADIO

async function radioFetch(path: string): Promise<unknown> {
  let lastError: unknown = null;
  for (const mirror of RADIO_MIRRORS) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 9000);
      const res = await fetch(`${mirror}${path}`, { signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new Error("No Radio Browser mirror answered.");
}

const RADIO_TAGS = ["", "jazz", "rock", "classical", "electronic", "lo-fi", "ambient", "news", "talk", "pop", "world", "chillout"];
const RADIO_COUNTRIES: { code: string; label: string }[] = [
  { code: "", label: "Everywhere" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "ES", label: "Spain" },
  { code: "IT", label: "Italy" },
  { code: "NL", label: "Netherlands" },
  { code: "JP", label: "Japan" },
  { code: "BR", label: "Brazil" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
];

export function MusicRadio() {
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [country, setCountry] = useState("");
  const [favorites, setFavorites] = useStoredState<RadioStation[]>(RADIO_FAV_KEY, EMPTY_STATIONS);
  const currentId = useCurrentTrackId();
  const loadRef = useRef<(q: string, t: string, c: string) => Promise<void>>(async () => {});

  useEffect(() => {
    let cancelled = false;
    const load = async (q: string, t: string, c: string) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ order: "votes", reverse: "true", hidebroken: "true", limit: "60" });
      if (q.trim()) params.set("name", q.trim());
      if (t) params.set("tag", t);
      if (c) params.set("countrycode", c);
      try {
        const raw = await radioFetch(`/json/stations/search?${params.toString()}`);
        if (!cancelled) setStations(parseStations(raw));
      } catch {
        if (!cancelled) setError("The station directory didn't answer — Radio Browser is community-run and has off days. Try again in a moment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadRef.current = load;
    void load("", "", "");
    return () => {
      cancelled = true;
    };
  }, []);

  const favUuids = favorites.map((f) => f.uuid);

  function stationRow(s: RadioStation, list: RadioStation[], index: number) {
    const track = stationToTrack(s);
    const isCurrent = currentId === track.id;
    const isFav = favUuids.includes(s.uuid);
    return (
      <li key={s.uuid} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${isCurrent ? "border-fuchsia-400/60 bg-fuchsia-400/10" : "border-line bg-pane"}`}>
        <button
          type="button"
          onClick={() => (isCurrent ? player.toggle() : player.playQueue(stationsToQueue(list), index))}
          aria-label={`${isCurrent ? "Pause" : "Play"} ${s.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fuchsia-400 text-sm text-void transition hover:bg-fuchsia-300"
        >
          <PlayGlyph active={isCurrent} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-semibold text-zinc-100">{s.name}</p>
          <p className="truncate text-xs text-zinc-500">
            {[s.codec || null, s.bitrate ? `${s.bitrate} kbps` : null, s.country || null, s.tags.slice(0, 3).join(", ") || null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span className="hidden shrink-0 font-mono text-xs text-zinc-500 sm:block">▲ {s.votes}</span>
        <button
          type="button"
          onClick={() => setFavorites(isFav ? favorites.filter((f) => f.uuid !== s.uuid) : [...favorites, s])}
          aria-label={isFav ? `Remove ${s.name} from favorites` : `Save ${s.name} to favorites`}
          aria-pressed={isFav}
          className={`shrink-0 text-lg leading-none ${isFav ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"}`}
        >
          {isFav ? "★" : "☆"}
        </button>
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadRef.current(query, tag, country);
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-52 flex-1">
          <Field label="Search stations">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “soma”, “bbc”, “drone”…" className={inputClass} aria-label="Search stations by name" />
          </Field>
        </div>
        <Field label="Country">
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              void loadRef.current(query, tag, e.target.value);
            }}
            className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-fuchsia-400"
            aria-label="Country"
          >
            {RADIO_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
        </Field>
        <ActionButton primary onClick={() => void loadRef.current(query, tag, country)}>Search</ActionButton>
      </form>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Genre">
        {RADIO_TAGS.map((t) => (
          <button
            key={t || "all"}
            type="button"
            aria-pressed={tag === t}
            onClick={() => {
              setTag(t);
              void loadRef.current(query, t, country);
            }}
            className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${tag === t ? "bg-fuchsia-400 text-void" : "border border-line text-zinc-400 hover:bg-pane2"}`}
          >
            {t === "" ? "All genres" : t}
          </button>
        ))}
      </div>

      <ErrorBox message={error} />

      {favorites.length > 0 && (
        <section aria-label="Your favorite stations" className="space-y-2">
          <h3 className="font-display text-sm font-bold text-white">Your favorites</h3>
          <ul className="space-y-2">{favorites.map((s, i) => stationRow(s, favorites, i))}</ul>
        </section>
      )}

      <section aria-label="Stations" className="space-y-2">
        <h3 className="font-display text-sm font-bold text-white">
          {loading ? "Tuning…" : `${stations.length} station${stations.length === 1 ? "" : "s"}`}
        </h3>
        {!loading && stations.length === 0 && !error && (
          <p className="text-sm text-zinc-400">No stations matched. Loosen the search — or browse by genre alone.</p>
        )}
        <ul className="space-y-2">{stations.map((s, i) => stationRow(s, stations, i))}</ul>
      </section>
      <p className="text-xs leading-relaxed text-zinc-500">
        The directory is Radio Browser, a free community project — stations are listed by its volunteers, and a listed
        station can still be off air. If one stays silent, that&apos;s the station, not your connection. Voting and
        bitrate figures are the directory&apos;s own.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------- THE VAULTS

export function MusicVaults() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tracksCache, setTracksCache] = useState<Record<string, PlayTrack[]>>({});
  const [loadingItem, setLoadingItem] = useState<string | null>(null);
  const [playlists, setPlaylists] = useStoredState<MusicPlaylist[]>(VAULT_PLAYLISTS_KEY, EMPTY_PLAYLISTS);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [targetPlaylist, setTargetPlaylist] = useState("");
  const currentId = useCurrentTrackId();

  async function search() {
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    const url =
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${q}) AND mediatype:audio`)}` +
      `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads&sort[]=${encodeURIComponent("downloads desc")}&rows=40&output=json`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setItems(parseArchiveSearch(await res.json()));
    } catch {
      setError("The Archive didn't answer — archive.org is a nonprofit library and occasionally breathes hard under load. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  async function openItem(item: ArchiveItem) {
    if (openId === item.identifier) {
      setOpenId(null);
      return;
    }
    setOpenId(item.identifier);
    if (tracksCache[item.identifier]) return;
    setLoadingItem(item.identifier);
    try {
      const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(item.identifier)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const tracks = archivePlayableTracks(await res.json(), item);
      setTracksCache((c) => ({ ...c, [item.identifier]: tracks }));
    } catch {
      setTracksCache((c) => ({ ...c, [item.identifier]: [] }));
    } finally {
      setLoadingItem(null);
    }
  }

  function addTrack(track: PlayTrack) {
    const target = playlists.find((p) => p.id === targetPlaylist) ?? playlists[0];
    if (!target) return;
    setPlaylists(playlists.map((p) => (p.id === target.id ? addToPlaylist(p, track) : p)));
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-52 flex-1">
          <Field label="Search the Internet Archive's audio">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Artist, album, a live show, an old-time radio drama…" className={inputClass} aria-label="Search the Internet Archive" />
          </Field>
        </div>
        <ActionButton primary onClick={() => void search()}>{loading ? "Digging…" : "Search"}</ActionButton>
      </form>
      <ErrorBox message={error} />
      {searched && !loading && items.length === 0 && !error && (
        <p className="text-sm text-zinc-400">Nothing in the vaults matched that. The Archive rewards the specific — try an artist plus a year, or a collection name.</p>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const tracks = tracksCache[item.identifier];
          const isOpen = openId === item.identifier;
          return (
            <article key={item.identifier} className="rounded-lg border border-line bg-pane p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-sm font-semibold text-zinc-100">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {item.creator ? `by ${item.creator} · ` : ""}
                    <a href={`https://archive.org/details/${item.identifier}`} target="_blank" rel="noreferrer" className="text-fuchsia-300 underline decoration-fuchsia-400/40 underline-offset-2 hover:text-fuchsia-200">
                      View on archive.org
                    </a>
                    {typeof item.downloads === "number" ? ` · ${item.downloads.toLocaleString()} downloads` : ""}
                  </p>
                </div>
                <ActionButton onClick={() => void openItem(item)}>{isOpen ? "Close" : "Tracks"}</ActionButton>
                {tracks && tracks.length > 0 && (
                  <ActionButton primary onClick={() => player.playQueue(tracks, 0)}>Play all</ActionButton>
                )}
              </div>
              {isOpen && (
                <div className="mt-3">
                  {loadingItem === item.identifier && <p className="text-sm text-zinc-400">Opening the vault…</p>}
                  {tracks && tracks.length === 0 && loadingItem !== item.identifier && (
                    <p className="text-sm text-zinc-400">No directly playable audio files in this item — some Archive items are sheet music, images, or data. The link above has the full record.</p>
                  )}
                  {tracks && tracks.length > 0 && (
                    <ul className="space-y-1.5">
                      {tracks.map((t, i) => (
                        <li key={t.id} className={`flex items-center gap-3 rounded-md border px-3 py-2 ${currentId === t.id ? "border-fuchsia-400/60 bg-fuchsia-400/10" : "border-line bg-pane2/50"}`}>
                          <button
                            type="button"
                            onClick={() => (currentId === t.id ? player.toggle() : player.playQueue(tracks, i))}
                            aria-label={`${currentId === t.id ? "Pause" : "Play"} ${t.title}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-400 text-xs text-void transition hover:bg-fuchsia-300"
                          >
                            <PlayGlyph active={currentId === t.id} />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-zinc-100">{t.title}</p>
                            <p className="truncate text-xs text-zinc-500">{t.detail}</p>
                          </div>
                          <button
                            type="button"
                            disabled={playlists.length === 0}
                            onClick={() => addTrack(t)}
                            className="shrink-0 rounded-md border border-line px-2 py-1 font-display text-xs text-zinc-300 transition hover:bg-pane3 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            + Playlist
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <section aria-label="Your playlists" className="space-y-3 rounded-lg border border-line bg-pane p-4">
        <h3 className="font-display text-sm font-bold text-white">Your playlists</h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-44 flex-1">
            <Field label="New playlist">
              <input value={newPlaylistName} onChange={(e) => setNewPlaylistName(e.target.value)} placeholder="Late night digging" className={inputClass} aria-label="New playlist name" />
            </Field>
          </div>
          <ActionButton
            onClick={() => {
              const name = newPlaylistName.trim();
              if (!name) return;
              const id = `pl-${Date.now().toString(36)}`;
              setPlaylists([...playlists, { id, name, tracks: [] }]);
              setTargetPlaylist(id);
              setNewPlaylistName("");
            }}
          >
            Create
          </ActionButton>
          {playlists.length > 1 && (
            <Field label="“+ Playlist” adds to">
              <select value={targetPlaylist || playlists[0].id} onChange={(e) => setTargetPlaylist(e.target.value)} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-fuchsia-400" aria-label="Target playlist">
                {playlists.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {playlists.length === 0 && <p className="text-sm text-zinc-400">No playlists yet — create one, then add tracks from any vault item. Playlists live only in this browser.</p>}
        {playlists.map((p) => (
          <div key={p.id} className="rounded-lg border border-line bg-pane2/50 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex-1 font-display text-sm font-semibold text-zinc-100">{p.name} <span className="font-normal text-zinc-500">({p.tracks.length})</span></p>
              <ActionButton primary onClick={() => p.tracks.length && player.playQueue(p.tracks, 0)}>Play</ActionButton>
              <ActionButton
                onClick={() => {
                  setPlaylists(playlists.filter((x) => x.id !== p.id));
                  if (targetPlaylist === p.id) setTargetPlaylist("");
                }}
              >
                Delete
              </ActionButton>
            </div>
            {p.tracks.length > 0 && (
              <ul className="mt-2 space-y-1">
                {p.tracks.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-2 text-sm text-zinc-300">
                    <button type="button" onClick={() => player.playQueue(p.tracks, i)} className="flex-1 truncate text-left hover:text-white">
                      {t.title} <span className="text-xs text-zinc-500">— {t.artist ?? ""}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${t.title} from ${p.name}`}
                      onClick={() => setPlaylists(playlists.map((x) => (x.id === p.id ? removeFromPlaylist(x, t.id) : x)))}
                      className="text-zinc-500 hover:text-red-300"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
      <p className="text-xs leading-relaxed text-zinc-500">
        Everything here streams from the Internet Archive, a nonprofit digital library — the recordings are public
        domain, Creative Commons, or shared by their creators, and each item&apos;s page on archive.org carries its
        license and attribution. Playlists never leave this browser.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------- YOUR SHELF

interface LocalEntry {
  id: string;
  name: string;
  size: number;
  url: string;
}

const CORS_EXPLAINER =
  "Your browser couldn't reach that server. If the address is right and the server is up, the usual cause is CORS: Navidrome and friends don't always tell browsers that other sites may call them. The fix lives on the server — allow this site's origin at its reverse proxy (the Navidrome recipe in our Stacks section shows the exact setting). Nothing about your music or your login reached lousuper.dev either way.";

export function MusicShelf() {
  const [tab, setTab] = useState<"files" | "server">("files");
  return (
    <div className="space-y-5">
      <div className="flex gap-2" role="tablist" aria-label="Shelf mode">
        <ActionButton primary={tab === "files"} onClick={() => setTab("files")}>Files on this device</ActionButton>
        <ActionButton primary={tab === "server"} onClick={() => setTab("server")}>Your server</ActionButton>
      </div>
      {tab === "files" ? <LocalFiles /> : <ServerConnect />}
    </div>
  );
}

function LocalFiles() {
  const [library, setLibrary] = useState<LocalEntry[]>([]);
  const [favNames, setFavNames] = useStoredState<string[]>(SHELF_FAV_KEY, EMPTY_STRINGS);
  const currentId = useCurrentTrackId();
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, []);

  function addFiles(files: FileList | File[]) {
    const next: LocalEntry[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("audio/") && !/\.(mp3|flac|ogg|oga|wav|m4a|opus)$/i.test(f.name)) continue;
      const url = URL.createObjectURL(f);
      urlsRef.current.push(url);
      next.push({ id: `local:${f.name}:${f.size}`, name: f.name.replace(/\.[^.]+$/, ""), size: f.size, url });
    }
    setLibrary((lib) => {
      const seen = new Set(lib.map((e) => e.id));
      return [...lib, ...next.filter((e) => !seen.has(e.id))];
    });
  }

  const tracks: PlayTrack[] = library.map((e) => ({
    id: e.id,
    title: e.name,
    artist: "On this device",
    src: e.url,
    source: "local",
    detail: `${(e.size / 1048576).toFixed(1)} MB`,
  }));

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className="rounded-lg border border-dashed border-fuchsia-400/40 bg-fuchsia-400/5 px-4 py-5 text-center"
      >
        <p className="text-sm text-zinc-300">Drop audio files here, or</p>
        <label className="mt-2 inline-block cursor-pointer rounded-md bg-fuchsia-400 px-4 py-2 font-display text-sm font-semibold text-void transition hover:bg-fuchsia-300">
          Pick files
          <input
            type="file"
            accept="audio/*,.flac,.ogg,.wav,.mp3,.m4a,.opus"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <p className="mt-2 text-xs text-zinc-500">MP3, FLAC, Ogg, WAV, M4A — played straight from this device. Nothing uploads anywhere.</p>
      </div>

      {library.length === 0 ? (
        <p className="text-sm text-zinc-400">
          Your shelf is empty. Add some files and press play. One honest limit: browsers don&apos;t let a web page hold
          onto your files between visits, so the shelf is stocked per session — your favorites below remember the
          names, and re-adding a file lights it back up.
        </p>
      ) : (
        <ul className="space-y-2">
          {library.map((e, i) => {
            const isFav = favNames.includes(e.name);
            const isCurrent = currentId === e.id;
            return (
              <li key={e.id} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${isCurrent ? "border-fuchsia-400/60 bg-fuchsia-400/10" : "border-line bg-pane"}`}>
                <button
                  type="button"
                  onClick={() => (isCurrent ? player.toggle() : player.playQueue(tracks, i))}
                  aria-label={`${isCurrent ? "Pause" : "Play"} ${e.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fuchsia-400 text-sm text-void transition hover:bg-fuchsia-300"
                >
                  <PlayGlyph active={isCurrent} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-semibold text-zinc-100">{e.name}</p>
                  <p className="text-xs text-zinc-500">{(e.size / 1048576).toFixed(1)} MB</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFavNames(toggleId(favNames, e.name))}
                  aria-label={isFav ? `Unstar ${e.name}` : `Star ${e.name}`}
                  aria-pressed={isFav}
                  className={`shrink-0 text-lg leading-none ${isFav ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"}`}
                >
                  {isFav ? "★" : "☆"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {favNames.length > 0 && (
        <p className="text-xs text-zinc-500">Starred on this shelf: {favNames.join(", ")} — names are remembered in this browser; the files themselves always stay on your device.</p>
      )}
    </div>
  );
}

type ServerView =
  | { kind: "artists" }
  | { kind: "albums" }
  | { kind: "artist-albums"; artistId: string; artistName: string }
  | { kind: "album-songs"; album: SubsonicAlbum }
  | { kind: "playlist-songs"; playlistId: string; playlistName: string };

function ServerConnect() {
  const [stored, setStored] = useStoredState<SubsonicCreds | null>(SERVER_KEY, null);
  const [base, setBase] = useState("");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ServerView>({ kind: "artists" });
  const [artists, setArtists] = useState<{ id: string; name: string; albumCount?: number }[]>([]);
  const [albums, setAlbums] = useState<SubsonicAlbum[]>([]);
  const [songs, setSongs] = useState<PlayTrack[]>([]);
  const [playlists, setPlaylists] = useState<{ id: string; name: string; songCount?: number }[]>([]);
  const [browsing, setBrowsing] = useState(false);
  const [salt] = useState(makeSalt);
  const currentId = useCurrentTrackId();
  const loadArtistsRef = useRef<(creds: SubsonicCreds) => Promise<void>>(async () => {});
  const autoLoadedRef = useRef(false);

  useEffect(() => {
    if (stored && !autoLoadedRef.current) {
      autoLoadedRef.current = true;
      void loadArtistsRef.current(stored);
    }
  }, [stored]);

  async function call(creds: SubsonicCreds, endpoint: string, extra: Record<string, string> = {}): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await fetch(subsonicUrl(creds, endpoint, extra, salt));
    } catch {
      throw new Error(CORS_EXPLAINER);
    }
    if (!res.ok) throw new Error(`The server answered HTTP ${res.status} — check the address and that the server is up.`);
    return unwrapSubsonic(await res.json());
  }

  async function loadArtists(creds: SubsonicCreds) {
    setBrowsing(true);
    setError(null);
    try {
      const body = await call(creds, "getArtists");
      setArtists(parseArtists(body));
      const pl = await call(creds, "getPlaylists");
      setPlaylists(parsePlaylists(pl));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your library.");
    } finally {
      setBrowsing(false);
    }
  }
  useEffect(() => {
    loadArtistsRef.current = loadArtists;
  });

  async function connect() {
    const creds: SubsonicCreds = { base: normalizeServerUrl(base), user: user.trim(), password };
    if (!creds.base || !creds.user || !creds.password) {
      setError("Fill in the server address, your username, and your password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await call(creds, "ping");
      setStored(creds);
      setPassword("");
      setView({ kind: "artists" });
      await loadArtists(creds);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't connect.");
    } finally {
      setBusy(false);
    }
  }

  async function openArtistAlbums(artistId: string, artistName: string) {
    if (!stored) return;
    setBrowsing(true);
    setError(null);
    try {
      const body = await call(stored, "getArtist", { id: artistId });
      setAlbums(parseAlbums(body));
      setView({ kind: "artist-albums", artistId, artistName });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load that artist.");
    } finally {
      setBrowsing(false);
    }
  }

  async function openAlbumsAz() {
    if (!stored) return;
    setBrowsing(true);
    setError(null);
    try {
      const body = await call(stored, "getAlbumList2", { type: "alphabeticalByName", size: "100" });
      setAlbums(parseAlbums(body));
      setView({ kind: "albums" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load albums.");
    } finally {
      setBrowsing(false);
    }
  }

  async function openAlbum(album: SubsonicAlbum) {
    if (!stored) return;
    setBrowsing(true);
    setError(null);
    try {
      const body = await call(stored, "getAlbum", { id: album.id });
      setSongs(
        parseSongs(
          body,
          (id) => subsonicUrl(stored, "stream", { id }, salt),
          (coverId) => subsonicUrl(stored, "getCoverArt", { id: coverId, size: "512" }, salt)
        )
      );
      setView({ kind: "album-songs", album });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open that album.");
    } finally {
      setBrowsing(false);
    }
  }

  async function openPlaylist(playlistId: string, playlistName: string) {
    if (!stored) return;
    setBrowsing(true);
    setError(null);
    try {
      const body = await call(stored, "getPlaylist", { id: playlistId });
      setSongs(
        parseSongs(
          body,
          (id) => subsonicUrl(stored, "stream", { id }, salt),
          (coverId) => subsonicUrl(stored, "getCoverArt", { id: coverId, size: "512" }, salt)
        )
      );
      setView({ kind: "playlist-songs", playlistId, playlistName });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open that playlist.");
    } finally {
      setBrowsing(false);
    }
  }

  if (!stored) {
    return (
      <div className="space-y-4">
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
          Run a music server of your own — Navidrome is the favorite, and our Stacks section has a one-click recipe —
          and this shelf becomes its player. Your browser talks <em>directly</em> to your server: the address and login
          below are stored only in this browser, your password is never sent as-is (the Subsonic token handshake sends
          a salted hash instead), and lousuper.dev never sees any of it.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Server address">
            <input value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://music.example.com" className={inputClass} autoComplete="url" />
          </Field>
          <Field label="Username">
            <input value={user} onChange={(e) => setUser(e.target.value)} className={inputClass} autoComplete="username" />
          </Field>
          <Field label="Password">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} autoComplete="current-password" />
          </Field>
        </div>
        <ErrorBox message={error} />
        <ActionButton primary onClick={() => void connect()}>{busy ? "Knocking…" : "Connect"}</ActionButton>
      </div>
    );
  }

  const songRow = (t: PlayTrack, i: number, queue: PlayTrack[]) => (
    <li key={t.id} className={`flex items-center gap-3 rounded-md border px-3 py-2 ${currentId === t.id ? "border-fuchsia-400/60 bg-fuchsia-400/10" : "border-line bg-pane2/50"}`}>
      <button
        type="button"
        onClick={() => (currentId === t.id ? player.toggle() : player.playQueue(queue, i))}
        aria-label={`${currentId === t.id ? "Pause" : "Play"} ${t.title}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-400 text-xs text-void transition hover:bg-fuchsia-300"
      >
        <PlayGlyph active={currentId === t.id} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-zinc-100">{t.title}</p>
        <p className="truncate text-xs text-zinc-500">{[t.artist, t.detail].filter(Boolean).join(" · ")}</p>
      </div>
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-pane px-3 py-2.5">
        <p className="flex-1 text-sm text-zinc-300">
          Connected to <span className="font-mono text-zinc-100">{stored.base}</span> as <span className="text-zinc-100">{stored.user}</span>
        </p>
        <ActionButton onClick={() => void loadArtists(stored)}>Refresh</ActionButton>
        <ActionButton
          onClick={() => {
            setStored(null);
            setArtists([]);
            setAlbums([]);
            setSongs([]);
            setPlaylists([]);
            setError(null);
          }}
        >
          Forget this server
        </ActionButton>
      </div>
      <ErrorBox message={error} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Browse">
        <button type="button" onClick={() => setView({ kind: "artists" })} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${view.kind === "artists" || view.kind === "artist-albums" ? "bg-fuchsia-400 text-void" : "border border-line text-zinc-400 hover:bg-pane2"}`}>Artists</button>
        <button type="button" onClick={() => void openAlbumsAz()} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${view.kind === "albums" ? "bg-fuchsia-400 text-void" : "border border-line text-zinc-400 hover:bg-pane2"}`}>Albums A–Z</button>
      </div>
      {browsing && <p className="text-sm text-zinc-400">Browsing your shelves…</p>}

      {(view.kind === "artists" || view.kind === "artist-albums") && view.kind === "artists" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <ul className="space-y-1.5">
            {artists.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => void openArtistAlbums(a.id, a.name)} className="w-full rounded-md border border-line bg-pane px-3 py-2 text-left text-sm text-zinc-200 transition hover:bg-pane2">
                  {a.name} {typeof a.albumCount === "number" && <span className="text-xs text-zinc-500">· {a.albumCount} album{a.albumCount === 1 ? "" : "s"}</span>}
                </button>
              </li>
            ))}
            {!browsing && artists.length === 0 && <li className="text-sm text-zinc-400">No artists came back — if the library is brand new, give the server a scan and hit Refresh.</li>}
          </ul>
          <div className="space-y-1.5">
            <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Server playlists</h4>
            {playlists.length === 0 && <p className="text-sm text-zinc-500">None yet.</p>}
            {playlists.map((p) => (
              <button key={p.id} type="button" onClick={() => void openPlaylist(p.id, p.name)} className="block w-full rounded-md border border-line bg-pane px-3 py-2 text-left text-sm text-zinc-200 transition hover:bg-pane2">
                {p.name} {typeof p.songCount === "number" && <span className="text-xs text-zinc-500">· {p.songCount}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {view.kind === "artist-albums" && (
        <div className="space-y-2">
          <h4 className="font-display text-sm font-bold text-white">{view.artistName}</h4>
          <AlbumGrid albums={albums} creds={stored} salt={salt} onOpen={(a) => void openAlbum(a)} />
        </div>
      )}
      {view.kind === "albums" && <AlbumGrid albums={albums} creds={stored} salt={salt} onOpen={(a) => void openAlbum(a)} />}
      {view.kind === "album-songs" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h4 className="flex-1 font-display text-sm font-bold text-white">{view.album.title}{view.album.artist ? <span className="font-normal text-zinc-400"> — {view.album.artist}</span> : null}</h4>
            <ActionButton primary onClick={() => songs.length && player.playQueue(songs, 0)}>Play album</ActionButton>
          </div>
          <ul className="space-y-1.5">{songs.map((t, i) => songRow(t, i, songs))}</ul>
        </div>
      )}
      {view.kind === "playlist-songs" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h4 className="flex-1 font-display text-sm font-bold text-white">{view.playlistName}</h4>
            <ActionButton primary onClick={() => songs.length && player.playQueue(songs, 0)}>Play playlist</ActionButton>
          </div>
          <ul className="space-y-1.5">{songs.map((t, i) => songRow(t, i, songs))}</ul>
        </div>
      )}
    </div>
  );
}

function AlbumGrid({ albums, creds, salt, onOpen }: { albums: SubsonicAlbum[]; creds: SubsonicCreds; salt: string; onOpen: (a: SubsonicAlbum) => void }) {
  if (albums.length === 0) return <p className="text-sm text-zinc-400">No albums here.</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {albums.map((a) => (
        <li key={a.id}>
          <button type="button" onClick={() => onOpen(a)} className="flex w-full items-center gap-3 rounded-lg border border-line bg-pane px-3 py-2.5 text-left transition hover:bg-pane2">
            {a.coverArt ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={subsonicUrl(creds, "getCoverArt", { id: a.coverArt, size: "96" }, salt)} alt="" className="h-11 w-11 shrink-0 rounded object-cover" loading="lazy" />
            ) : (
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded bg-pane3 text-lg">♪</span>
            )}
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-semibold text-zinc-100">{a.title}</span>
              <span className="block truncate text-xs text-zinc-500">{[a.artist, typeof a.songCount === "number" ? `${a.songCount} tracks` : null].filter(Boolean).join(" · ")}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
