"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "lousuper.dev-local-storage";
const cache = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/**
 * useState backed by localStorage, implemented with useSyncExternalStore so
 * server rendering and the first client render agree (both use the fallback),
 * then the stored value is picked up without a hydration mismatch.
 */
export function useStoredState<T>(key: string, fallback: T): [T, (next: T) => void] {
  const getSnapshot = useCallback((): T => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return fallback;
    }
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value as T;
    let value = fallback;
    if (raw) {
      try {
        value = JSON.parse(raw) as T;
      } catch {
        value = fallback;
      }
    }
    cache.set(key, { raw, value });
    return value;
  }, [key, fallback]);

  const getServerSnapshot = useCallback(() => fallback, [fallback]);
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const set = useCallback(
    (next: T) => {
      const raw = JSON.stringify(next);
      try {
        localStorage.setItem(key, raw);
      } catch {
        // Storage unavailable (private mode, quota) — in-memory cache still updates.
      }
      cache.set(key, { raw, value: next });
      window.dispatchEvent(new Event(EVENT));
    },
    [key]
  );

  return [value, set];
}

const EMPTY_LIST: string[] = [];
const FAV_KEY = "lousuper.dev:favorites";
const RECENT_KEY = "lousuper.dev:recent";

export function useFavorites() {
  const [favorites, setFavorites] = useStoredState<string[]>(FAV_KEY, EMPTY_LIST);
  const toggle = useCallback(
    (slug: string) => {
      setFavorites(favorites.includes(slug) ? favorites.filter((s) => s !== slug) : [...favorites, slug]);
    },
    [favorites, setFavorites]
  );
  return { favorites, toggle };
}

export function useRecent() {
  const [recent, setRecent] = useStoredState<string[]>(RECENT_KEY, EMPTY_LIST);
  const push = useCallback(
    (slug: string) => {
      if (recent[0] === slug) return;
      setRecent([slug, ...recent.filter((s) => s !== slug)].slice(0, 8));
    },
    [recent, setRecent]
  );
  return { recent, push };
}
