// Text utilities: Base64, URL encoding, counting, lorem ipsum, diff.

export function base64Encode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function base64Decode(input: string): string {
  const cleaned = input.trim().replace(/\s+/g, "");
  const bin = atob(cleaned);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function base64UrlEncode(input: string): string {
  return base64Encode(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(input: string): string {
  let s = input.trim().replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return base64Decode(s);
}

/** Encode a full URL: spaces and non-ASCII get percent-encoded, but the
 *  URL's own structure ( : / ? & = # ) is left intact. For encoding a single
 *  value that goes INSIDE a URL, use urlEncodeComponent instead. */
export function urlEncode(input: string): string {
  return encodeURI(input);
}

export function urlDecode(input: string): string {
  return decodeURIComponent(input.trim());
}

export function urlEncodeComponent(input: string): string {
  return encodeURIComponent(input).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()
  );
}

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingTimeMinutes: number;
  longestWord: string;
}

export function countText(input: string): TextStats {
  const characters = input.length;
  const charactersNoSpaces = input.replace(/\s/g, "").length;
  const wordsArr = input.trim() ? input.trim().split(/\s+/) : [];
  const words = input.trim() ? wordsArr.length : 0;
  const sentences = input.trim()
    ? input.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
    : 0;
  const paragraphs = input.trim()
    ? input.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : 0;
  const lines = input ? input.split("\n").length : 0;
  const longestWord = wordsArr.reduce(
    (a, w) => (w.replace(/[^\p{L}\p{N}'-]/gu, "").length > a.length ? w.replace(/[^\p{L}\p{N}'-]/gu, "") : a),
    ""
  );
  return {
    characters,
    charactersNoSpaces,
    words,
    sentences,
    paragraphs,
    lines,
    readingTimeMinutes: words ? Math.max(1, Math.round(words / 200)) : 0,
    longestWord,
  };
}

const LOREM_WORDS =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi architecto beatae vitae dicta explicabo nemo enim ipsam voluptatem quia voluptas aspernatur odit aut fugit consequuntur magni dolores eos ratione sequi nesciunt neque porro quisquam dolorem numquam eius modi tempora incidunt magnam quaerat".split(
    " "
  );

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function generateLorem(
  count: number,
  unit: "paragraphs" | "sentences" | "words",
  seed = 42,
  startWithLorem = true
): string {
  // Robustness: a typed, cleared, or runaway amount can never produce an
  // empty result or an unbounded one — clamp to the advertised ranges.
  const limits = { paragraphs: 50, sentences: 200, words: 1000 } as const;
  const safe = Number.isFinite(count) ? Math.trunc(count) : 1;
  const n = Math.min(limits[unit], Math.max(1, safe));
  count = n;
  const rand = seededRandom(seed);
  const pick = () => LOREM_WORDS[Math.floor(rand() * LOREM_WORDS.length)];
  const sentence = (first = false) => {
    const nWords = 6 + Math.floor(rand() * 10);
    const words: string[] = [];
    if (first && startWithLorem) words.push("Lorem", "ipsum", "dolor", "sit", "amet,");
    while (words.length < nWords) words.push(pick());
    const s = words.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  };
  if (unit === "words") {
    const words = startWithLorem ? ["Lorem", "ipsum", "dolor", "sit", "amet"] : [];
    while (words.length < count) words.push(pick());
    const joined = words.slice(0, count).join(" ");
    return startWithLorem ? joined : joined.charAt(0).toUpperCase() + joined.slice(1);
  }
  if (unit === "sentences") {
    return Array.from({ length: count }, (_, i) => sentence(i === 0)).join(" ");
  }
  return Array.from({ length: count }, (_, p) => {
    const n = 3 + Math.floor(rand() * 3);
    return Array.from({ length: n }, (_, i) => sentence(p === 0 && i === 0)).join(" ");
  }).join("\n\n");
}

export type DiffLineType = "same" | "added" | "removed";
export interface DiffLine {
  type: DiffLineType;
  text: string;
}

/** Line-based diff using LCS dynamic programming. */
export function diffLines(a: string, b: string): DiffLine[] {
  const aLines = a.split("\n");
  const bLines = b.split("\n");
  const m = aLines.length;
  const n = bLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        aLines[i] === bLines[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (aLines[i] === bLines[j]) {
      out.push({ type: "same", text: aLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "removed", text: aLines[i] });
      i++;
    } else {
      out.push({ type: "added", text: bLines[j] });
      j++;
    }
  }
  while (i < m) out.push({ type: "removed", text: aLines[i++] });
  while (j < n) out.push({ type: "added", text: bLines[j++] });
  return out;
}
