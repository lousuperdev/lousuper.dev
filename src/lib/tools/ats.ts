// ATS Resume Checker logic — a keyword mirror, not a recruiter oracle.
// Extracts the posting's vocabulary (unigrams + bigrams, stopword-filtered,
// frequency-weighted) and checks which of it the resume actually uses.
// Pure functions; the component feeds it two pasted texts.

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "in", "for", "with", "on", "at",
  "by", "from", "as", "is", "are", "was", "were", "be", "been", "being",
  "will", "would", "can", "could", "should", "may", "might", "must",
  "you", "your", "yours", "we", "our", "ours", "they", "their", "them",
  "he", "she", "his", "her", "it", "its", "this", "that", "these", "those",
  "who", "what", "when", "where", "which", "how", "why", "all", "any",
  "about", "into", "over", "under", "between", "through", "during",
  "experience", "work", "working", "team", "role", "job", "position",
  "candidate", "responsibilities", "requirements", "required", "preferred",
  "skills", "ability", "abilities", "strong", "excellent", "good", "great",
  "including", "include", "includes", "etc", "per", "plus", "years", "year",
  "day", "days", "help", "support", "ensure", "across", "within", "using",
  "used", "use", "new", "other", "more", "most", "such", "than", "then",
  "also", "well", "one", "two", "first", "based", "opportunity", "company",
  "business", "join", "us", "looking", "ideal", "passion", "passionate",
  "environment", "fast", "paced", "drive", "driven", "proven", "track",
  "record", "degree", "bachelor", "bachelors", "equivalent", "related",
  "field", "fields", "knowledge", "understanding", "familiarity",
]);

/** Lowercase word tokens, keeping tech tokens like c++, c#, node.js intact-ish. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]|[a-z0-9]/g) ?? [])
    .map((t) => t.replace(/[./-]+$/, ""))
    .filter((t) => t.length > 0);
}

function isContentWord(token: string): boolean {
  if (STOPWORDS.has(token)) return false;
  if (/^\d+$/.test(token)) return false;
  return token.length >= 2;
}

export interface KeywordStat {
  term: string;
  count: number;
  phrase: boolean;
}

/** The posting's vocabulary: content unigrams and adjacent content bigrams,
    ranked by frequency (ties broken by first appearance). */
export function extractKeywords(posting: string, limit = 40): KeywordStat[] {
  const tokens = tokenize(posting);
  const counts = new Map<string, { count: number; first: number; phrase: boolean }>();

  const bump = (term: string, phrase: boolean, at: number) => {
    const cur = counts.get(term);
    if (cur) cur.count += 1;
    else counts.set(term, { count: 1, first: at, phrase });
  };

  tokens.forEach((token, i) => {
    if (!isContentWord(token)) return;
    bump(token, false, i);
    const next = tokens[i + 1];
    if (next && isContentWord(next)) bump(`${token} ${next}`, true, i);
  });

  return [...counts.entries()]
    .map(([term, v]) => ({ term, count: v.count, phrase: v.phrase, first: v.first }))
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, limit)
    .map(({ term, count, phrase }) => ({ term, count, phrase }));
}

export interface AtsResult {
  keywords: KeywordStat[];
  matched: KeywordStat[];
  missing: KeywordStat[];
  /** Matched share of the keyword list, weighted by posting frequency. */
  coveragePct: number;
}

/** Check a resume against the posting's keywords. Unigrams match on token
    equality; bigrams match on the normalized phrase appearing in the resume. */
export function checkResume(posting: string, resume: string, limit = 40): AtsResult {
  const keywords = extractKeywords(posting, limit);
  const resumeTokens = new Set(tokenize(resume));
  const resumeText = ` ${tokenize(resume).join(" ")} `;

  const matched: KeywordStat[] = [];
  const missing: KeywordStat[] = [];
  for (const kw of keywords) {
    const hit = kw.phrase ? resumeText.includes(` ${kw.term} `) : resumeTokens.has(kw.term);
    (hit ? matched : missing).push(kw);
  }

  const totalWeight = keywords.reduce((s, k) => s + k.count, 0);
  const matchedWeight = matched.reduce((s, k) => s + k.count, 0);
  const coveragePct = totalWeight === 0 ? 0 : Math.round((matchedWeight / totalWeight) * 100);

  return { keywords, matched, missing, coveragePct };
}
