"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  initialGitState,
  gitCommit,
  gitBranch,
  gitCheckout,
  gitMerge,
  parseGitCommand,
  type GitState,
} from "@/lib/tools/gitsim";
import {
  initialShellState,
  runCommand,
  displayPath,
  cwdPath,
  getNode,
  type ShellState,
} from "@/lib/tools/shell";
import { scoreTyping, TYPING_SNIPPETS } from "@/lib/tools/typing";
import { useStoredState } from "@/lib/useLocalTools";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass } from "@/components/ui";

// ------------------------------------------------------------ Git Simulator

const LANE_COLORS = ["#22d3ee", "#f472b6", "#a3e635", "#fbbf24", "#a78bfa", "#fb923c", "#34d399", "#f87171"];
const ROW_H = 48;
const LANE_W = 52;

export function GitSimulator() {
  const [state, setState] = useState<GitState>(initialGitState);
  const [message, setMessage] = useState("");
  const [branchName, setBranchName] = useState("");
  const [selected, setSelected] = useState("main");
  const [cmdLine, setCmdLine] = useState("");
  const [log, setLog] = useState<{ text: string; error?: boolean }[]>([
    { text: "A fresh repo with one commit on main. Branch off, commit on both sides, then merge — watch what the graph does." },
  ]);

  const say = (text: string, error = false) => setLog((l) => [{ text, error }, ...l].slice(0, 6));

  function apply(next: GitState, note?: string, error?: string) {
    if (error) return say(error, true);
    setState(next);
    if (note) say(note);
  }

  function doCommit() {
    const next = gitCommit(state, message || "Work in progress");
    setState(next);
    say(`Committed on ${state.head}: "${next.commits[next.commits.length - 1].message}"`);
    setMessage("");
  }

  function doBranch() {
    const { state: next, error } = gitBranch(state, branchName);
    apply(next, error ? undefined : `Branch "${branchName.trim()}" created at the current commit. It points here until you commit on it.`, error);
    if (!error) setBranchName("");
  }

  function doCheckout(name: string) {
    const { state: next, error } = gitCheckout(state, name);
    apply(next, error ? undefined : `Switched to ${name}. New commits now land on this branch.`, error);
  }

  function doMerge(name: string) {
    const { state: next, error, note } = gitMerge(state, name);
    apply(next, note, error);
  }

  function runTyped() {
    const line = cmdLine.trim();
    if (!line) return;
    const createMatch = line.match(/^(?:git\s+)?checkout\s+-b\s+(\S+)$/) || line.match(/^(?:git\s+)?switch\s+-c\s+(\S+)$/);
    if (createMatch) {
      const created = gitBranch(state, createMatch[1]);
      if (created.error) say(created.error, true);
      else {
        const moved = gitCheckout(created.state, createMatch[1]);
        setState(moved.state);
        say(`Branch "${createMatch[1]}" created and checked out.`);
      }
      setCmdLine("");
      return;
    }
    const cmd = parseGitCommand(line);
    if (!cmd) {
      say(`Not a command the simulator knows: try "git commit -m msg", "git branch name", "git checkout name", "git merge name".`, true);
      return;
    }
    if (cmd.kind === "commit") { setState(gitCommit(state, cmd.message)); say(`Committed on ${state.head}: "${cmd.message}"`); }
    else if (cmd.kind === "branch") doBranch2(cmd.name);
    else if (cmd.kind === "checkout") doCheckout(cmd.name);
    else if (cmd.kind === "merge") doMerge(cmd.name);
    else if (cmd.kind === "reset") { setState(initialGitState()); say("Fresh repo. One commit, one branch, infinite potential."); }
    else if (cmd.kind === "help") say("Commands: commit -m, branch, checkout (-b creates), merge, reset.");
    setCmdLine("");
  }

  function doBranch2(name: string) {
    const { state: next, error } = gitBranch(state, name);
    apply(next, error ? undefined : `Branch "${name}" created.`, error);
  }

  const commits = useMemo(() => [...state.commits].sort((a, b) => b.id - a.id), [state.commits]);
  const yOf = (id: number) => 26 + (state.commits.length - id) * ROW_H;
  const xOf = (lane: number) => 30 + lane * LANE_W;
  const byId = useMemo(() => new Map(state.commits.map((c) => [c.id, c])), [state.commits]);
  const maxLane = Math.max(0, ...state.commits.map((c) => c.lane));
  const width = xOf(maxLane) + 430;
  const height = 26 + state.commits.length * ROW_H + 10;
  const branchNames = Object.keys(state.branches);
  const mergeTargets = branchNames.filter((b) => b !== state.head);

  return (
    <div className="space-y-5">
      <div className="overflow-auto rounded-lg border border-line bg-void">
        <svg width={width} height={height} role="img" aria-label="Git commit graph" className="min-w-full">
          {commits.map((c) =>
            c.parents.map((p) => {
              const parent = byId.get(p);
              if (!parent) return null;
              const x1 = xOf(c.lane);
              const y1 = yOf(c.id);
              const x2 = xOf(parent.lane);
              const y2 = yOf(parent.id);
              const color = LANE_COLORS[parent.lane % LANE_COLORS.length];
              return (
                <path
                  key={`${c.id}-${p}`}
                  d={x1 === x2 ? `M ${x1} ${y1} L ${x2} ${y2}` : `M ${x1} ${y1} C ${x1} ${y1 + (y2 - y1) / 2}, ${x2} ${y1 + (y2 - y1) / 2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  opacity={0.75}
                />
              );
            })
          )}
          {commits.map((c) => {
            const tips = branchNames.filter((b) => state.branches[b] === c.id);
            return (
              <g key={c.id}>
                <circle cx={xOf(c.lane)} cy={yOf(c.id)} r={10} fill="#171233" stroke={LANE_COLORS[c.lane % LANE_COLORS.length]} strokeWidth={3} />
                <text x={xOf(c.lane)} y={yOf(c.id) + 3.5} textAnchor="middle" fontSize={9} fill="#e4e4e7" fontFamily="monospace">{c.id}</text>
                <text x={xOf(maxLane) + 34} y={yOf(c.id) + 4} fontSize={13} fill="#e4e4e7" fontFamily="monospace">
                  {c.message}
                </text>
                {tips.map((b, i) => (
                  <g key={b} transform={`translate(${xOf(maxLane) + 34 + 0}, ${yOf(c.id) - 24 - i * 0})`}>
                    <text fontSize={11} fontFamily="monospace" fill={b === state.head ? "#fde047" : LANE_COLORS[(state.branchLanes[b] ?? 0) % LANE_COLORS.length]} dx={i * 0} dy={-2 - i * 14}>
                      {b === state.head ? `◆ HEAD → ${b}` : `◇ ${b}`}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex gap-2">
          <input className={inputClass + " font-mono"} placeholder="Commit message" value={message} onChange={(e) => setMessage(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doCommit()} aria-label="Commit message" />
          <ActionButton primary onClick={doCommit}>Commit</ActionButton>
        </div>
        <div className="flex gap-2">
          <input className={inputClass + " font-mono"} placeholder="New branch name" value={branchName} onChange={(e) => setBranchName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doBranch()} aria-label="New branch name" />
          <ActionButton onClick={doBranch}>Branch</ActionButton>
        </div>
        <div className="flex gap-2">
          <select value={selected} onChange={(e) => setSelected(e.target.value)} className="w-full rounded-lg border border-line bg-field px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Branch to switch to">
            {branchNames.map((b) => (
              <option key={b} value={b}>{b}{b === state.head ? " (current)" : ""}</option>
            ))}
          </select>
          <ActionButton onClick={() => doCheckout(selected)}>Checkout</ActionButton>
        </div>
        <div className="flex gap-2">
          <select value={mergeTargets.includes(selected) ? selected : mergeTargets[0] ?? ""} onChange={(e) => setSelected(e.target.value)} className="w-full rounded-lg border border-line bg-field px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Branch to merge in" disabled={mergeTargets.length === 0}>
            {mergeTargets.length === 0 && <option value="">No other branches yet</option>}
            {mergeTargets.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <ActionButton onClick={() => mergeTargets.length && doMerge(mergeTargets.includes(selected) ? selected : mergeTargets[0])}>Merge into {state.head}</ActionButton>
        </div>
      </div>

      <div className="flex gap-2">
        <span aria-hidden className="pt-2 font-display font-bold text-emerald-400">$</span>
        <input
          className={inputClass + " font-mono"}
          placeholder='Or type it like the real thing: git checkout -b feature'
          value={cmdLine}
          onChange={(e) => setCmdLine(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runTyped()}
          spellCheck={false}
          aria-label="Type a git command"
        />
        <ActionButton onClick={() => { setState(initialGitState()); say("Fresh repo. One commit, one branch, infinite potential."); }}>Reset</ActionButton>
      </div>

      <div aria-live="polite" className="space-y-1">
        {log.map((l, i) => (
          <p key={i} className={`font-mono text-xs ${l.error ? "text-red-300" : i === 0 ? "text-zinc-200" : "text-zinc-500"}`}>{l.text}</p>
        ))}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The lesson in one graph: branches are just labels stuck on commits. Merging a branch that has simply moved
        ahead is a <em>fast-forward</em> — the label slides. When both sides have new commits, Git creates a merge
        commit with two parents to tie the lines together. Try it: branch, commit, checkout main, commit, merge.
      </p>
    </div>
  );
}

// ---------------------------------------------------------- Regex Adventure

interface RegexLevel {
  title: string;
  brief: string;
  hint: string;
  samples: { text: string; shouldMatch: boolean }[];
}

const REGEX_LEVELS: RegexLevel[] = [
  {
    title: "Say the word",
    brief: "A regex finds its pattern anywhere inside a string. Make one that finds the word cat.",
    hint: "Just type the word itself: cat",
    samples: [
      { text: "the cat sat", shouldMatch: true },
      { text: "catapult", shouldMatch: true },
      { text: "the dog sat", shouldMatch: false },
      { text: "concatenate", shouldMatch: true },
    ],
  },
  {
    title: "The wildcard",
    brief: "A dot . matches any single character. Match c, then any one character, then t.",
    hint: "c.t",
    samples: [
      { text: "cat", shouldMatch: true },
      { text: "cut", shouldMatch: true },
      { text: "c9t", shouldMatch: true },
      { text: "ct", shouldMatch: false },
      { text: "coat", shouldMatch: false },
    ],
  },
  {
    title: "Digits in the wild",
    brief: "\\d matches a digit, and + means 'one or more of the thing before it'. Find runs of digits.",
    hint: "\\d+",
    samples: [
      { text: "room 101", shouldMatch: true },
      { text: "abc3", shouldMatch: true },
      { text: "no digits here", shouldMatch: false },
      { text: "call 555 0199", shouldMatch: true },
    ],
  },
  {
    title: "Starts with",
    brief: "^ anchors the match to the start of the string. Match strings that begin with fix.",
    hint: "^fix",
    samples: [
      { text: "fix the bug", shouldMatch: true },
      { text: "fix", shouldMatch: true },
      { text: "prefix", shouldMatch: false },
      { text: "a fix", shouldMatch: false },
    ],
  },
  {
    title: "Ends with",
    brief: "$ anchors to the end. Match strings that finish with the word end.",
    hint: "end$",
    samples: [
      { text: "the end", shouldMatch: true },
      { text: "end", shouldMatch: true },
      { text: "endless", shouldMatch: false },
      { text: "bend over", shouldMatch: false },
    ],
  },
  {
    title: "The guest list",
    brief: "Square brackets are a guest list of allowed characters: [aeiou] matches one vowel. Match a single hex digit — 0-9 or a-f.",
    hint: "[0-9a-f]",
    samples: [
      { text: "f", shouldMatch: true },
      { text: "9", shouldMatch: true },
      { text: "c", shouldMatch: true },
      { text: "g", shouldMatch: false },
      { text: "z", shouldMatch: false },
    ],
  },
  {
    title: "Stretch it",
    brief: "{2,} means 'at least twice'. Match an l followed by two or more o's — a very drawn-out lol.",
    hint: "lo{2,}",
    samples: [
      { text: "lool", shouldMatch: true },
      { text: "loooool", shouldMatch: true },
      { text: "lol", shouldMatch: false },
      { text: "lal", shouldMatch: false },
    ],
  },
  {
    title: "Either or",
    brief: "Parentheses group, and | means or. Match strings containing cat or dog.",
    hint: "(cat|dog)",
    samples: [
      { text: "hotdog stand", shouldMatch: true },
      { text: "catfish", shouldMatch: true },
      { text: "birdwatching", shouldMatch: false },
      { text: "the doghouse", shouldMatch: true },
    ],
  },
  {
    title: "Escape the dot",
    brief: "A real dot needs a backslash: \\. matches a literal period. Find example.com exactly.",
    hint: "example\\.com",
    samples: [
      { text: "example.com", shouldMatch: true },
      { text: "visit example.com today", shouldMatch: true },
      { text: "exampleXcom", shouldMatch: false },
      { text: "example-com", shouldMatch: false },
    ],
  },
  {
    title: "Date hunter — final level",
    brief: "Combine everything: four digits, a dash, two digits, a dash, two digits. ISO dates only.",
    hint: "\\d{4}-\\d{2}-\\d{2}",
    samples: [
      { text: "2026-12-20", shouldMatch: true },
      { text: "due 2026-01-05, ship it", shouldMatch: true },
      { text: "20-12-2026", shouldMatch: false },
      { text: "2026/01/05", shouldMatch: false },
      { text: "2026-1-5", shouldMatch: false },
    ],
  },
];

export function RegexAdventure() {
  const [saved, setSaved] = useStoredState<number>("lousuper.dev:regex-adventure", 0);
  const [level, setLevel] = useState(saved);
  const [pattern, setPattern] = useState("");
  const [showHint, setShowHint] = useState(false);
  const current = REGEX_LEVELS[Math.min(level, REGEX_LEVELS.length - 1)];
  const finished = level >= REGEX_LEVELS.length;

  const evaluation = useMemo(() => {
    if (!pattern) return null;
    let re: RegExp;
    try {
      re = new RegExp(pattern);
    } catch {
      return { invalid: true as const, results: [] as boolean[] };
    }
    return { invalid: false as const, results: current.samples.map((s) => re.test(s.text) === s.shouldMatch) };
  }, [pattern, current]);

  const cleared = evaluation !== null && !evaluation.invalid && evaluation.results.every(Boolean);

  function advance() {
    const next = level + 1;
    setLevel(next);
    setSaved(Math.max(saved, next));
    setPattern("");
    setShowHint(false);
  }

  if (finished) {
    return (
      <div className="space-y-4 text-center">
        <p className="font-display text-3xl font-bold text-white">Quest complete 🏆</p>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-400">
          You cleared all {REGEX_LEVELS.length} levels — literals, wildcards, classes, anchors, repetition, groups,
          and escapes. That is genuinely most of everyday regex. The wild patterns out there are just these moves,
          stacked.
        </p>
        <ActionButton onClick={() => { setLevel(0); setPattern(""); }}>Play again</ActionButton>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" aria-label="Progress">
        {REGEX_LEVELS.map((l, i) => (
          <button
            key={l.title}
            type="button"
            disabled={i > saved}
            onClick={() => { setLevel(i); setPattern(""); setShowHint(false); }}
            className={`h-2.5 w-8 rounded-full ${i < saved ? "bg-emerald-400" : i === level ? "bg-yellow-300" : "bg-pane3"} disabled:opacity-40`}
            aria-label={`Level ${i + 1}: ${l.title}`}
          />
        ))}
        <span className="ml-2 font-display text-xs text-zinc-400">Level {level + 1} of {REGEX_LEVELS.length}</span>
      </div>
      <div>
        <h3 className="font-display text-lg font-bold text-white">{current.title}</h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-300">{current.brief}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-1 rounded-lg border border-line bg-field px-3 py-2 font-mono text-base">
          <span className="text-zinc-500">/</span>
          <input
            className="w-full bg-transparent text-zinc-100 outline-none placeholder-zinc-500"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="type your pattern…"
            spellCheck={false}
            aria-label="Your regex pattern"
          />
          <span className="text-zinc-500">/</span>
        </div>
        <button type="button" onClick={() => setShowHint((s) => !s)} className="font-display text-xs text-cyan-300 hover:text-cyan-200">
          {showHint ? "Hide hint" : "Need a hint?"}
        </button>
      </div>
      {showHint && <p className="font-mono text-sm text-amber-300">Hint: {current.hint}</p>}
      {evaluation?.invalid && <ErrorBox message="That pattern does not compile yet — check for unclosed brackets or a trailing backslash." />}
      <ul className="space-y-1.5">
        {current.samples.map((s, i) => {
          const ok = evaluation && !evaluation.invalid ? evaluation.results[i] : null;
          return (
            <li key={i} className={`flex items-center gap-3 rounded-md border px-3 py-2 font-mono text-sm ${ok === null ? "border-line bg-field text-zinc-300" : ok ? "border-emerald-500/40 bg-emerald-500/5 text-zinc-200" : "border-red-500/40 bg-red-500/5 text-zinc-200"}`}>
              <span aria-hidden>{ok === null ? "·" : ok ? "✓" : "✗"}</span>
              <span className="flex-1 break-all">{s.text}</span>
              <span className={`font-display text-[10px] font-bold uppercase tracking-widest ${s.shouldMatch ? "text-emerald-300" : "text-red-300"}`}>
                {s.shouldMatch ? "must match" : "must not match"}
              </span>
            </li>
          );
        })}
      </ul>
      {cleared && (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
          <p className="flex-1 text-sm text-emerald-200">Level cleared — every string behaves. 🎉</p>
          <ActionButton primary onClick={advance}>{level + 1 >= REGEX_LEVELS.length ? "Finish the quest" : "Next level"}</ActionButton>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------ Linux Trainer

interface Mission {
  title: string;
  brief: string;
  hint: string;
  check: (state: ShellState, last: string) => boolean;
}

const HOME = "/home/cadet";

const MISSIONS: Mission[] = [
  {
    title: "Where are you?",
    brief: "Every terminal session starts somewhere. Ask the shell where you are with pwd (print working directory).",
    hint: "Type: pwd",
    check: (_s, last) => last === "pwd",
  },
  {
    title: "Look around",
    brief: "List what is in this directory with ls.",
    hint: "Type: ls",
    check: (_s, last) => /^ls$/.test(last),
  },
  {
    title: "Read the welcome",
    brief: "There is a file called welcome.txt. Print its contents with cat.",
    hint: "Type: cat welcome.txt",
    check: (_s, last) => /^cat\s+welcome\.txt$/.test(last),
  },
  {
    title: "Go exploring",
    brief: "Step into the projects directory with cd.",
    hint: "Type: cd projects",
    check: (s) => cwdPath(s) === `${HOME}/projects`,
  },
  {
    title: "Deeper",
    brief: "Inside projects there is an arcade directory. Go one level deeper.",
    hint: "Type: cd arcade",
    check: (s) => cwdPath(s) === `${HOME}/projects/arcade`,
  },
  {
    title: "Read the scores",
    brief: "The arcade keeps a highscores.txt. Read it.",
    hint: "Type: cat highscores.txt",
    check: (_s, last) => /^cat\s+.*highscores\.txt$/.test(last),
  },
  {
    title: "Head home",
    brief: "However deep you are, ~ always means your home directory. cd back home.",
    hint: "Type: cd ~  (cd .. twice also works)",
    check: (s, last) => cwdPath(s) === HOME && /^cd\b/.test(last),
  },
  {
    title: "Find the hidden file",
    brief: "Files starting with a dot are hidden from plain ls. Use the -a flag to reveal everything in your home directory.",
    hint: "Type: ls -a",
    check: (s, last) => cwdPath(s) === HOME && /^ls\s+(-[a-z]*a[a-z]*|--all)\b/.test(last),
  },
  {
    title: "Make your mark",
    brief: "Create a directory of your own in your home folder. Call it hq.",
    hint: "Type: mkdir hq",
    check: (s) => getNode(s.root, ["home", "cadet", "hq"])?.dir === true,
  },
  {
    title: "Leave a note",
    brief: "echo can write to a file with the > redirect. Write anything you like into a file called note.txt in your home directory.",
    hint: "Type: echo I was here > note.txt",
    check: (s) => {
      const n = getNode(s.root, ["home", "cadet", "note.txt"]);
      return !!n && !n.dir && (n.content ?? "").trim().length > 0;
    },
  },
  {
    title: "Clean up",
    brief: "The old todo.txt has served its purpose. Delete it with rm.",
    hint: "Type: rm todo.txt  (from your home directory)",
    check: (s) => getNode(s.root, ["home", "cadet", "todo.txt"]) === null,
  },
];

interface TermLine {
  kind: "cmd" | "out" | "sys";
  text: string;
}

export function LinuxTrainer() {
  const [shell, setShell] = useState<ShellState>(initialShellState);
  const [mission, setMission] = useState(0);
  const [lines, setLines] = useState<TermLine[]>([
    { kind: "sys", text: "SHELL SCHOOL training terminal — a simulated machine. Nothing here is real, so break things freely." },
    { kind: "sys", text: "Type 'help' for the command set. Your first mission is below the terminal." },
  ]);
  const [input, setInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const done = mission >= MISSIONS.length;
  const current = MISSIONS[Math.min(mission, MISSIONS.length - 1)];

  function submit() {
    const raw = input;
    const prompt = `cadet@arcade-01:${displayPath(shell)}$`;
    const result = runCommand(shell, raw);
    let nextLines: TermLine[] = result.clear
      ? []
      : [...lines, { kind: "cmd", text: `${prompt} ${raw}` }, ...result.output.map((text) => ({ kind: "out" as const, text }))];
    let nextMission = mission;
    let guard = 0;
    while (nextMission < MISSIONS.length && MISSIONS[nextMission].check(result.state, raw.trim()) && guard++ < 3) {
      nextLines = [...nextLines, { kind: "sys", text: `✓ Mission complete: ${MISSIONS[nextMission].title}` }];
      nextMission++;
    }
    if (nextMission >= MISSIONS.length && mission < MISSIONS.length) {
      nextLines = [...nextLines, { kind: "sys", text: "🎓 All missions complete. You are officially dangerous at a command line." }];
    }
    setShell(result.state);
    setLines(nextLines);
    setMission(nextMission);
    setShowHint(false);
    setInput("");
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  function reset() {
    setShell(initialShellState());
    setMission(0);
    setLines([{ kind: "sys", text: "Fresh terminal. The filesystem has been rebuilt — missions reset." }]);
    setShowHint(false);
  }

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-line bg-void">
        <div className="flex items-center gap-2 border-b border-line bg-pane px-3 py-2">
          <span aria-hidden className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-500/70" />
            <span className="h-3 w-3 rounded-full bg-amber-400/70" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
          </span>
          <span className="font-display text-xs text-zinc-400">cadet@arcade-01 — training shell</span>
          <span className="ml-auto font-display text-xs text-zinc-500">Mission {Math.min(mission + 1, MISSIONS.length)}/{MISSIONS.length}</span>
        </div>
        <div ref={scrollRef} className="h-72 overflow-y-auto p-3 font-mono text-[13px] leading-relaxed" aria-live="polite">
          {lines.map((l, i) => (
            <p key={i} className={l.kind === "cmd" ? "text-zinc-100" : l.kind === "sys" ? "text-yellow-200/90" : "whitespace-pre-wrap text-zinc-400"}>
              {l.text}
            </p>
          ))}
          <form
            onSubmit={(e) => { e.preventDefault(); submit(); }}
            className="mt-1 flex items-center gap-2"
          >
            <label htmlFor="shell-input" className="shrink-0 text-emerald-400">cadet@arcade-01:{displayPath(shell)}$</label>
            <input
              id="shell-input"
              className="w-full bg-transparent text-zinc-100 outline-none"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </form>
        </div>
      </div>
      {!done ? (
        <div className="rounded-lg border border-yellow-300/30 bg-yellow-300/5 px-4 py-3">
          <p className="font-display text-sm font-bold text-yellow-200">Mission {mission + 1}: {current.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-300">{current.brief}</p>
          <button type="button" onClick={() => setShowHint((s) => !s)} className="mt-2 font-display text-xs text-cyan-300 hover:text-cyan-200">
            {showHint ? "Hide hint" : "Stuck? Show the hint"}
          </button>
          {showHint && <p className="mt-1 font-mono text-sm text-amber-300">{current.hint}</p>}
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          🎓 Course complete — pwd, ls, cd, cat, mkdir, echo with redirect, rm, and the hidden-file trick are all yours now.
        </div>
      )}
      <div className="flex items-center gap-3">
        <ActionButton onClick={reset}>Reset the training machine</ActionButton>
        <div className="flex gap-1" aria-label="Mission progress">
          {MISSIONS.map((m, i) => (
            <span key={m.title} className={`h-2 w-5 rounded-full ${i < mission ? "bg-emerald-400" : i === mission ? "bg-yellow-300" : "bg-pane3"}`} title={m.title} />
          ))}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------- Typing Race

export function TypingRace() {
  const [snippetIdx, setSnippetIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const snippet = TYPING_SNIPPETS[snippetIdx];
  const target = snippet.code;
  const complete = typed.length >= target.length;

  // Tick a clock state while a race is running so the live score can
  // update without reading the wall clock during render.
  useEffect(() => {
    if (startedAt === null || finishedAt !== null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [startedAt, finishedAt]);

  const liveScore = useMemo(() => {
    if (startedAt === null) return null;
    const end = finishedAt ?? Math.max(now, startedAt);
    return scoreTyping(target, typed, Math.max(end - startedAt, 1));
  }, [target, typed, startedAt, finishedAt, now]);

  function onType(value: string) {
    const v = value.slice(0, target.length);
    if (startedAt === null && v.length > 0) setStartedAt(Date.now());
    if (v.length >= target.length && finishedAt === null) setFinishedAt(Date.now());
    setTyped(v);
  }

  function restart(idx: number) {
    setSnippetIdx(idx);
    setTyped("");
    setStartedAt(null);
    setFinishedAt(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a snippet">
        {TYPING_SNIPPETS.map((s, i) => (
          <button
            key={s.label}
            type="button"
            onClick={() => restart(i)}
            className={`rounded-full border px-3 py-1 font-display text-xs ${i === snippetIdx ? "border-yellow-300/60 bg-yellow-300/10 text-yellow-200" : "border-line text-zinc-300 hover:bg-pane2"}`}
            aria-pressed={i === snippetIdx}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="rounded-lg border border-line bg-void p-4 font-mono text-base leading-loose sm:text-lg" aria-label="Type this code">
        {target.split("").map((ch, i) => {
          const t = typed[i];
          const cls = t === undefined ? "text-zinc-500" : t === ch ? "text-emerald-300" : "bg-red-500/30 text-red-200";
          return (
            <span key={i} className={cls}>{ch}</span>
          );
        })}
      </div>
      <Field label={complete ? "Finished!" : startedAt ? "Keep going…" : "Start typing to start the clock"}>
        <input
          className={inputClass + " font-mono text-base"}
          value={typed}
          onChange={(e) => onType(e.target.value)}
          placeholder="Type the code above, exactly…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={complete}
        />
      </Field>
      <StatGrid
        stats={[
          { label: "WPM", value: liveScore ? String(liveScore.wpm) : "—" },
          { label: "Raw WPM", value: liveScore ? String(liveScore.rawWpm) : "—" },
          { label: "Accuracy", value: liveScore ? `${liveScore.accuracy}%` : "—" },
          { label: "Time", value: liveScore && startedAt ? `${liveScore.elapsedSeconds}s` : "—" },
        ]}
      />
      {complete && liveScore && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-yellow-300/40 bg-yellow-300/10 px-4 py-3">
          <p className="flex-1 text-sm text-yellow-100">
            🏁 {liveScore.wpm} WPM at {liveScore.accuracy}% accuracy — {liveScore.correctChars} of {target.length} characters clean.
            {liveScore.wpm >= 60 ? " That's fast. The keyboard fears you." : liveScore.wpm >= 40 ? " Solid pace — accuracy first, speed follows." : " Every pro started here. Run it again and beat the clock."}
          </p>
          <ActionButton primary onClick={() => restart(snippetIdx)}>Race it again</ActionButton>
          <ActionButton onClick={() => restart((snippetIdx + 1) % TYPING_SNIPPETS.length)}>Next snippet</ActionButton>
        </div>
      )}
    </div>
  );
}
