"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  TERMINAL_MISSIONS,
  TERMINAL_TOUR,
  completeTerminalInput,
  getTermNode,
  initialTerminalFilesystem,
  initialTerminalState,
  promptFor,
  runTerminalCommand,
  type TerminalState,
} from "@/lib/tools/terminal";

interface TermLine {
  kind: "cmd" | "out" | "sys";
  text: string;
}

function bootLines(): TermLine[] {
  const motd = getTermNode(initialTerminalFilesystem(), ["etc", "motd"])?.content ?? "";
  return [
    ...motd.replace(/\n$/, "").split("\n").map((text) => ({ kind: "sys" as const, text })),
    { kind: "sys", text: "Skills transfer to a real machine; files don't. Type `help` any time." },
  ];
}

export function PracticeTerminal() {
  const [shell, setShell] = useState<TerminalState>(initialTerminalState);
  const [lines, setLines] = useState<TermLine[]>(bootLines);
  const [input, setInput] = useState("");
  const [mission, setMission] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [histIdx, setHistIdx] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const missionsDone = mission >= TERMINAL_MISSIONS.length;
  const current = TERMINAL_MISSIONS[Math.min(mission, TERMINAL_MISSIONS.length - 1)];
  const tourActive = tourStep !== null && tourStep < TERMINAL_TOUR.length;
  const tourDone = tourStep !== null && tourStep >= TERMINAL_TOUR.length;

  function scrollDown() {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  function run(raw: string) {
    const prompt = promptFor(shell);
    const result = runTerminalCommand(shell, raw);
    let nextLines: TermLine[] = result.clear
      ? []
      : [
          ...lines,
          { kind: "cmd", text: `${prompt} ${raw}` },
          ...result.output.map((text) => ({ kind: "out" as const, text })),
        ];
    let nextMission = mission;
    let guard = 0;
    while (
      nextMission < TERMINAL_MISSIONS.length &&
      TERMINAL_MISSIONS[nextMission].check(result.state, raw.trim()) &&
      guard++ < 3
    ) {
      nextLines = [
        ...nextLines,
        { kind: "sys", text: `✓ Mission complete: ${TERMINAL_MISSIONS[nextMission].title}` },
      ];
      nextMission++;
    }
    if (nextMission >= TERMINAL_MISSIONS.length && mission < TERMINAL_MISSIONS.length) {
      nextLines = [
        ...nextLines,
        { kind: "sys", text: "🎓 All missions complete. The practice range is yours — the real servers are next, and they are exactly this, with consequences." },
      ];
    }
    setShell(result.state);
    setLines(nextLines);
    setMission(nextMission);
    setShowHint(false);
    setHistIdx(null);
    scrollDown();
  }

  function submit() {
    run(input);
    setInput("");
  }

  function runTourStep() {
    if (!tourActive) return;
    run(TERMINAL_TOUR[tourStep].command);
    setTourStep(tourStep + 1);
  }

  function doComplete() {
    const { completed, candidates } = completeTerminalInput(shell, input);
    if (completed !== input) {
      setInput(completed);
    } else if (candidates.length > 1) {
      setLines([
        ...lines,
        { kind: "cmd", text: `${promptFor(shell)} ${input}` },
        { kind: "out", text: candidates.join("  ") },
      ]);
      scrollDown();
    }
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Tab") {
      e.preventDefault();
      doComplete();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const hist = shell.history.filter((h) => h.length > 0);
      if (hist.length === 0) return;
      const idx = histIdx === null ? hist.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(idx);
      setInput(hist[idx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx === null) return;
      const hist = shell.history.filter((h) => h.length > 0);
      const idx = histIdx + 1;
      if (idx >= hist.length) {
        setHistIdx(null);
        setInput("");
      } else {
        setHistIdx(idx);
        setInput(hist[idx]);
      }
    }
  }

  function insertText(text: string) {
    setInput((prev) => prev + text);
    inputRef.current?.focus();
  }

  function reset() {
    setShell(initialTerminalState());
    setMission(0);
    setTourStep(null);
    setShowHint(false);
    setHistIdx(null);
    setInput("");
    setLines([{ kind: "sys", text: "Fresh terminal. The filesystem has been rebuilt — missions and tour reset." }]);
  }

  const chipClass =
    "flex h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-pane px-3 font-mono text-sm text-zinc-200 active:bg-zinc-700/40";

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-line bg-void">
        <div className="flex items-center gap-2 border-b border-line bg-pane px-3 py-2">
          <span aria-hidden className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-500/70" />
            <span className="h-3 w-3 rounded-full bg-amber-400/70" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
          </span>
          <span className="font-display text-xs text-zinc-400">lou@practice-box — simulated shell</span>
          <span className="ml-auto font-display text-xs text-zinc-500">
            Mission {Math.min(mission + 1, TERMINAL_MISSIONS.length)}/{TERMINAL_MISSIONS.length}
          </span>
        </div>
        <div
          ref={scrollRef}
          className="h-80 overflow-y-auto p-3 font-mono text-sm leading-relaxed"
          aria-live="polite"
          onClick={() => inputRef.current?.focus()}
        >
          {lines.map((l, i) => (
            <p
              key={i}
              className={
                l.kind === "cmd"
                  ? "whitespace-pre-wrap text-zinc-100"
                  : l.kind === "sys"
                    ? "whitespace-pre-wrap text-indigo-300/90"
                    : "whitespace-pre-wrap text-zinc-400"
              }
            >
              {l.text}
            </p>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="mt-1 flex items-center gap-2"
          >
            <label htmlFor="practice-terminal-input" className="shrink-0 text-emerald-400">
              {promptFor(shell)}
            </label>
            <input
              id="practice-terminal-input"
              ref={inputRef}
              className="w-full bg-transparent font-mono text-base text-zinc-100 outline-none"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setHistIdx(null);
              }}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Terminal command line"
            />
          </form>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-pane px-3 py-2">
          <button type="button" className={chipClass} onClick={doComplete} aria-label="Tab completion">
            Tab
          </button>
          <button
            type="button"
            className={chipClass}
            aria-label="Previous command"
            onClick={() => {
              const hist = shell.history.filter((h) => h.length > 0);
              if (!hist.length) return;
              const idx = histIdx === null ? hist.length - 1 : Math.max(0, histIdx - 1);
              setHistIdx(idx);
              setInput(hist[idx]);
              inputRef.current?.focus();
            }}
          >
            ↑
          </button>
          <button type="button" className={chipClass} onClick={() => insertText(" | ")} aria-label="Insert pipe">
            |
          </button>
          <button type="button" className={chipClass} onClick={() => insertText("~/")} aria-label="Insert home path">
            ~/
          </button>
          <button type="button" className={chipClass} onClick={() => insertText(" > ")} aria-label="Insert redirect">
            &gt;
          </button>
          <span className="ml-auto text-xs text-zinc-500">No sound. No server. No mercy for typos — just like the real thing.</span>
        </div>
      </div>

      {tourActive ? (
        <div className="rounded-lg border border-indigo-400/30 bg-indigo-400/5 px-4 py-3">
          <p className="font-display text-sm font-bold text-indigo-200">
            Tour {tourStep + 1}/{TERMINAL_TOUR.length}: {TERMINAL_TOUR[tourStep].title}
          </p>
          <p className="mt-1 text-sm text-zinc-300">{TERMINAL_TOUR[tourStep].say}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={runTourStep}
              className="flex h-11 items-center rounded-lg bg-indigo-500/90 px-4 font-mono text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Run: {TERMINAL_TOUR[tourStep].command}
            </button>
            <button
              type="button"
              onClick={() => setTourStep(null)}
              className="flex h-11 items-center rounded-lg border border-line px-4 text-sm text-zinc-300"
            >
              Leave the tour
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTourStep(0)}
            className="flex h-11 items-center rounded-lg border border-indigo-400/40 bg-indigo-400/10 px-4 text-sm font-semibold text-indigo-200"
          >
            {tourDone ? "Take the tour again" : "Take the guided tour"}
          </button>
          <button
            type="button"
            onClick={reset}
            className="flex h-11 items-center rounded-lg border border-line px-4 text-sm text-zinc-300"
          >
            Reset the terminal
          </button>
          <span className="text-xs text-zinc-500">
            Brand new to this? <Link href="/tools/linux-trainer" className="text-indigo-300 underline">SHELL SCHOOL</Link> is the
            gentler on-ramp. Rehearsing a real install? The{" "}
            <Link href="/stacks/party-line" className="text-indigo-300 underline">PARTY LINE blueprint</Link> is the real thing.
          </span>
        </div>
      )}

      {!missionsDone ? (
        <div className="rounded-lg border border-yellow-300/30 bg-yellow-300/5 px-4 py-3">
          <p className="font-display text-sm font-bold text-yellow-200">
            Mission {mission + 1}: {current.title}
          </p>
          <p className="mt-1 text-sm text-zinc-300">{current.brief}</p>
          {showHint ? (
            <p className="mt-2 font-mono text-sm text-yellow-100/90">{current.hint}</p>
          ) : (
            <button type="button" onClick={() => setShowHint(true)} className="mt-2 text-sm text-yellow-200 underline">
              Show me a hint
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-4 py-3">
          <p className="font-display text-sm font-bold text-emerald-200">All missions complete 🎓</p>
          <p className="mt-1 text-sm text-zinc-300">
            You have driven the full command set: pipes, redirects, permissions, the works. The filesystem is still
            here to play with — or hit Reset and run it again faster.
          </p>
        </div>
      )}
    </div>
  );
}
