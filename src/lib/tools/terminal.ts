// COMMAND POST engine: a complete simulated Unix shell for the Practice
// Terminal. A real implemented command set over a virtual filesystem with
// permission bits that actually gate access — not canned responses.
// Nothing here touches a real machine; the whole world is this data.
// Pure functions throughout so the test suite can drive entire sessions.

export interface TermNode {
  name: string;
  dir: boolean;
  content?: string;
  /** Unix permission bits, e.g. 0o644 for a file, 0o755 for a directory. */
  mode: number;
  children?: Map<string, TermNode>;
}

function dir(name: string, mode: number, children: TermNode[] = []): TermNode {
  return { name, dir: true, mode, children: new Map(children.map((c) => [c.name, c])) };
}

function file(name: string, content = "", mode = 0o644): TermNode {
  return { name, dir: false, content, mode };
}

export const TERM_USER = "lou";
export const TERM_HOST = "practice-box";
export const HOME_SEGS = ["home", "lou"];
export const HOME_PATH = "/home/lou";

const MOTD = [
  "Welcome to the lousuper.dev PRACTICE terminal — a simulator.",
  "Nothing here is a real machine. Break things; the Reset button forgives all.",
  "Type `help` for the command set, or take the guided tour under the terminal.",
  "",
].join("\n");

const COMPOSE = [
  "# PARTY LINE — the practice copy. The real blueprint lives in Stacks.",
  "services:",
  "  postgres:",
  "    image: postgres:16-alpine",
  "  synapse:",
  "    image: matrixdotorg/synapse:latest",
  "    depends_on:",
  "      - postgres",
  "  element:",
  "    image: vectorim/element-web:latest",
  "    depends_on:",
  "      - synapse",
  "",
].join("\n");

const SERVER_LOG = [
  "2026-12-20 21:58:11 INFO  practice-box boot complete",
  "2026-12-20 21:59:02 INFO  chat server listening on 443",
  "2026-12-20 22:03:44 WARN  disk at 71% — media retention is doing its job",
  "2026-12-20 22:07:19 ERROR failed to fetch remote room directory (retry 1)",
  "2026-12-20 22:07:24 INFO  remote room directory recovered",
  "2026-12-20 22:11:03 ERROR certificate check failed for old subdomain",
  "2026-12-20 22:12:40 INFO  backup snapshot written",
  "2026-12-20 22:15:57 WARN  one login attempt from an unrecognized network",
  "2026-12-20 22:16:02 ERROR login rejected: bad password (attempt 2)",
  "2026-12-20 22:16:09 ERROR login rejected: bad password (attempt 3)",
  "2026-12-20 22:16:31 INFO  login accepted after second factor",
  "2026-12-20 22:20:00 INFO  nightly build shift started",
  "",
].join("\n");

export function initialTerminalFilesystem(): TermNode {
  return dir("/", 0o755, [
    dir("etc", 0o755, [
      file("motd", MOTD),
      file("hostname", "practice-box\n"),
    ]),
    dir("home", 0o755, [
      dir("lou", 0o755, [
        file(".bashrc", "# practice shell startup — hidden from plain ls, like all dotfiles\nexport EDITOR=nano\nalias ll='ls -l'\n"),
        file(
          "readme.txt",
          [
            "Hello, lou. This is your practice home directory.",
            "",
            "Everything in this terminal is simulated: the files, the folders,",
            "even the little server humming in the logs. Skills transfer to a",
            "real machine; files do not. Nothing you type here can break",
            "anything that matters.",
            "",
            "New to the shell? Type `tour` — no wait, this shell is honest:",
            "use the Take the tour button under the terminal. In a hurry?",
            "`help` lists every command, and `help grep` explains one.",
            "",
            "Places worth poking:",
            "  projects/party-line/   the chat-server blueprint, rehearsed",
            "  logs/server.log        a log with secrets in it (grep ERROR)",
            "  vault.txt              locked. chmod is the key. You will see.",
            "",
          ].join("\n")
        ),
        file(
          "todo.txt",
          [
            "1. rehearse the PARTY LINE install before touching a real server",
            "2. count the ERROR lines in the server log",
            "3. crack the vault (permissions, not force)",
            "4. ship something",
            "",
          ].join("\n")
        ),
        file(
          "vault.txt",
          [
            "You opened the vault with permissions, not force. Correct.",
            "The combination was never the point — the mode bits were:",
            "a file at 000 refuses its own owner until the owner says otherwise.",
            "That is the whole lesson of chmod, and now it is yours.",
            "",
          ].join("\n"),
          0o000
        ),
        dir("logs", 0o755, [file("server.log", SERVER_LOG)]),
        dir("projects", 0o755, [
          dir("party-line", 0o755, [
            file(
              "README.md",
              [
                "# PARTY LINE (practice copy)",
                "",
                "Your own private chat server: Matrix Synapse for the server,",
                "Element Web for the client, Postgres for the database.",
                "This folder is a rehearsal space. Practice the inspection",
                "commands here — cat the compose file, grep the images —",
                "then run the real install from the PARTY LINE blueprint",
                "in Stacks when your hands know the steps.",
                "",
              ].join("\n")
            ),
            file("docker-compose.yml", COMPOSE),
            file(
              "install-notes.txt",
              [
                "Install rehearsal notes (the real guide lives in Stacks):",
                "  1. docker compose up -d        <- starts the whole stack",
                "  2. docker compose logs -f      <- watch it boot, Ctrl-C exits",
                "  3. register the admin account  <- once, then close signups",
                "Practice reading the compose file first: it names three",
                "services and two images worth grepping for.",
                "",
              ].join("\n")
            ),
          ]),
          dir("squeeze-play", 0o755, [
            file(
              "notes.md",
              [
                "# SQUEEZE PLAY — field notes",
                "Act 1: the arena. gzip, brotli, and zstd walk in; one walks out.",
                "Act 2: our own compressor enters. It has to win in public.",
                "",
              ].join("\n")
            ),
          ]),
        ]),
        dir("scripts", 0o755, [
          file("hello.sh", "#!/bin/sh\necho \"hello from a file that is not executable (yet)\"\n"),
        ]),
      ]),
    ]),
    dir("var", 0o755, [dir("log", 0o755, [file("practice.log", "boot ok\nlesson started\n")])]),
  ]);
}

export interface TerminalState {
  root: TermNode;
  cwd: string[];
  history: string[];
  env: Record<string, string>;
}

export function initialTerminalState(): TerminalState {
  return {
    root: initialTerminalFilesystem(),
    cwd: [...HOME_SEGS],
    history: [],
    env: {
      HOME: HOME_PATH,
      USER: TERM_USER,
      LOGNAME: TERM_USER,
      HOSTNAME: TERM_HOST,
      SHELL: "/bin/practice",
      PATH: "/usr/local/bin:/usr/bin:/bin",
      TERM: "xterm-256color",
    },
  };
}

export function termCwdPath(state: TerminalState): string {
  return "/" + state.cwd.join("/");
}

export function termDisplayPath(state: TerminalState): string {
  const p = termCwdPath(state);
  if (p === HOME_PATH) return "~";
  if (p.startsWith(HOME_PATH + "/")) return "~" + p.slice(HOME_PATH.length);
  return p;
}

export function promptFor(state: TerminalState): string {
  return `${TERM_USER}@${TERM_HOST}:${termDisplayPath(state)}$`;
}

/** Resolve a typed path to absolute segments, or null if it escapes root. */
export function resolveTermPath(state: TerminalState, path: string): string[] | null {
  let segs: string[];
  let rest = path;
  if (rest === "~") return [...HOME_SEGS];
  if (rest.startsWith("~/")) {
    segs = [...HOME_SEGS];
    rest = rest.slice(2);
  } else if (rest.startsWith("/")) {
    segs = [];
    rest = rest.slice(1);
  } else {
    segs = [...state.cwd];
  }
  for (const part of rest.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      segs.pop(); // at root, .. stays at root, like a real shell
    } else segs.push(part);
  }
  return segs;
}

export function getTermNode(root: TermNode, segs: string[]): TermNode | null {
  let node = root;
  for (const seg of segs) {
    if (!node.dir || !node.children) return null;
    const next = node.children.get(seg);
    if (!next) return null;
    node = next;
  }
  return node;
}

function cloneTermRoot(root: TermNode): TermNode {
  const copy = (n: TermNode): TermNode => ({
    name: n.name,
    dir: n.dir,
    content: n.content,
    mode: n.mode,
    children: n.children ? new Map([...n.children].map(([k, v]) => [k, copy(v)])) : undefined,
  });
  return copy(root);
}

export function modeToString(mode: number, isDir: boolean): string {
  const bits: [number, string][] = [
    [0o400, "r"], [0o200, "w"], [0o100, "x"],
    [0o040, "r"], [0o020, "w"], [0o010, "x"],
    [0o004, "r"], [0o002, "w"], [0o001, "x"],
  ];
  return (isDir ? "d" : "-") + bits.map(([b, ch]) => (mode & b ? ch : "-")).join("");
}

const canRead = (n: TermNode) => (n.mode & 0o400) !== 0;
const canWrite = (n: TermNode) => (n.mode & 0o200) !== 0;
const canExec = (n: TermNode) => (n.mode & 0o100) !== 0;

// ---------- tokenizing, expansion, pipelines ----------

/** Expand $VAR and ${VAR} from env. */
function expandVars(text: string, env: Record<string, string>): string {
  return text.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (_m, a, b) => env[a ?? b] ?? "");
}

/** Split a command line on unquoted pipes. */
export function splitPipeline(line: string): string[] {
  const stages: string[] = [];
  let cur = "";
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === "|") {
      stages.push(cur);
      cur = "";
    } else cur += ch;
  }
  stages.push(cur);
  return stages;
}

interface Token {
  text: string;
}

/** Tokenize one pipeline stage, honoring quotes and $ expansion. */
export function tokenizeStage(stage: string, env: Record<string, string>): Token[] {
  const tokens: Token[] = [];
  let cur = "";
  let has = false;
  let i = 0;
  const push = () => {
    if (has) tokens.push({ text: cur });
    cur = "";
    has = false;
  };
  while (i < stage.length) {
    const ch = stage[i];
    if (ch === "'") {
      has = true;
      i++;
      while (i < stage.length && stage[i] !== "'") cur += stage[i++];
      i++; // closing quote
    } else if (ch === '"') {
      has = true;
      i++;
      let inner = "";
      while (i < stage.length && stage[i] !== '"') {
        if (stage[i] === "\\" && i + 1 < stage.length && (stage[i + 1] === '"' || stage[i + 1] === "\\" || stage[i + 1] === "$")) {
          inner += stage[i + 1];
          i += 2;
        } else inner += stage[i++];
      }
      i++;
      cur += expandVars(inner, env);
    } else if (ch === " " || ch === "\t") {
      push();
      i++;
    } else if (ch === "\\" && i + 1 < stage.length) {
      has = true;
      cur += stage[i + 1];
      i += 2;
    } else {
      has = true;
      // unquoted run up to whitespace or quote, with $ expansion
      let run = "";
      while (i < stage.length && !" \t'\"\\".includes(stage[i])) run += stage[i++];
      cur += expandVars(run, env);
    }
  }
  push();
  // ~ expansion at the start of a token
  return tokens.map((t) =>
    t.text === "~" || t.text.startsWith("~/") ? { text: HOME_PATH + t.text.slice(1) } : t
  );
}

interface Redirect {
  target: string;
  append: boolean;
}

/** Pull > and >> redirections out of a token list. */
function extractRedirect(tokens: Token[]): { args: string[]; redirect?: Redirect } {
  const args: string[] = [];
  let redirect: Redirect | undefined;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].text;
    if (t === ">" || t === ">>") {
      const target = tokens[i + 1]?.text;
      if (target) {
        redirect = { target, append: t === ">>" };
        i++;
      }
    } else if (t.startsWith(">>") && t.length > 2) {
      redirect = { target: t.slice(2), append: true };
    } else if (t.startsWith(">") && t.length > 1) {
      redirect = { target: t.slice(1), append: false };
    } else args.push(t);
  }
  return { args, redirect };
}

// ---------- command implementations ----------

interface CmdResult {
  state: TerminalState;
  stdout: string;
  stderr: string[];
  clear?: boolean;
}

type CmdFn = (state: TerminalState, args: string[], stdin: string, now: Date) => CmdResult;

const ok = (state: TerminalState, stdout = "", stderr: string[] = []): CmdResult => ({ state, stdout, stderr });
const lines = (arr: string[]): string => (arr.length ? arr.join("\n") + "\n" : "");
const splitLines = (text: string): string[] => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));

function flagsAndOperands(args: string[]): { flags: string; operands: string[] } {
  let flags = "";
  const operands: string[] = [];
  let noMoreFlags = false;
  for (const a of args) {
    if (!noMoreFlags && a === "--") noMoreFlags = true;
    else if (!noMoreFlags && a.startsWith("-") && a.length > 1 && a !== "-") flags += a.slice(1);
    else operands.push(a);
  }
  return { flags, operands };
}

function readFileArg(
  state: TerminalState,
  cmd: string,
  path: string
): { node: TermNode; segs: string[] } | { error: string } {
  const segs = resolveTermPath(state, path);
  const node = segs ? getTermNode(state.root, segs) : null;
  if (!segs || !node) return { error: `${cmd}: ${path}: No such file or directory` };
  if (node.dir) return { error: `${cmd}: ${path}: Is a directory` };
  if (!canRead(node)) return { error: `${cmd}: ${path}: Permission denied` };
  return { node, segs };
}

const COMMAND_HELP: Record<string, string> = {
  pwd: "pwd — print the directory you are standing in.",
  ls: "ls [-la] [path] — list files. -l long format (permissions, size), -a includes hidden dotfiles.",
  cd: "cd [path] — change directory. No argument goes home (~). .. goes up one level.",
  cat: "cat <file>... — print file contents. Several files print back to back. cat - reads the pipe.",
  echo: "echo [-n] <text> — print text. echo text > file writes it; >> appends. $VARIABLES expand.",
  touch: "touch <file> — create an empty file, or leave an existing one untouched.",
  mkdir: "mkdir [-p] <dir> — create a directory. -p creates parents and forgives existing ones.",
  rm: "rm [-rf] <path> — delete. Directories need -r. Write-protected files need -f (or a chmod first).",
  cp: "cp [-r] <source> <dest> — copy a file (or, with -r, a directory tree).",
  mv: "mv <source> <dest> — move or rename.",
  grep: "grep [-i] [-v] [-n] [-c] [-r] <pattern> [file...] — print lines matching a pattern (a regular expression). With no file, it searches whatever the pipe sends it.",
  head: "head [-n N] [file] — the first N lines (default 10) of a file or the pipe.",
  tail: "tail [-n N] [file] — the last N lines (default 10) of a file or the pipe.",
  wc: "wc [-l] [-w] [-c] [file...] — count lines, words, and bytes. No flags means all three.",
  sort: "sort [-r] [-n] [file] — sort lines alphabetically (or numerically with -n, reversed with -r).",
  uniq: "uniq [file] — collapse runs of identical neighboring lines (sort first, usually).",
  find: "find [path] [-name pattern] — list everything under a path; * works as a wildcard in -name.",
  chmod: "chmod <mode> <path> — change permission bits. Octal (644, 755, 400) or symbolic (u+x, u=rw, a+r, go-w). Bits gate real access here: a 000 file refuses even you.",
  history: "history — every command this session remembers, numbered. Up-arrow walks it too.",
  clear: "clear — wipe the scrollback. The filesystem keeps everything; only the view resets.",
  whoami: "whoami — the name this shell knows you by.",
  hostname: "hostname — the name of this (imaginary) machine.",
  date: "date — the current date and time, as the shell sees it.",
  env: "env — the environment variables. export NAME=value sets one; unset NAME removes one.",
  export: "export NAME=value — set an environment variable. echo $NAME reads it back.",
  help: "help [command] — the command set, or one command explained.",
  man: "man <command> — the same explanation as help <command>. Old habits welcome.",
  exit: "exit — there is no exit. It is a browser tab. (Try it; the shell has opinions.)",
  sudo: "sudo — no. (Try it; the shell has opinions about this too.)",
};

export const TERMINAL_COMMANDS = Object.keys(COMMAND_HELP).sort();

const cmdPwd: CmdFn = (state) => ok(state, termCwdPath(state) + "\n");
const cmdWhoami: CmdFn = (state) => ok(state, TERM_USER + "\n");
const cmdHostname: CmdFn = (state) => ok(state, TERM_HOST + "\n");

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad2 = (n: number) => String(n).padStart(2, "0");

const cmdDate: CmdFn = (state, _args, _stdin, now) =>
  ok(
    state,
    `${WEEKDAYS[now.getUTCDay()]} ${MONTHS[now.getUTCMonth()]} ${pad2(now.getUTCDate())} ` +
      `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}:${pad2(now.getUTCSeconds())} UTC ${now.getUTCFullYear()}\n`
  );

const cmdEcho: CmdFn = (state, args) => {
  let newline = true;
  const rest = [...args];
  if (rest[0] === "-n") {
    newline = false;
    rest.shift();
  }
  return ok(state, rest.join(" ") + (newline ? "\n" : ""));
};

const cmdEnv: CmdFn = (state) => {
  const all: Record<string, string> = { ...state.env, PWD: termCwdPath(state) };
  return ok(state, lines(Object.keys(all).sort().map((k) => `${k}=${all[k]}`)));
};

const cmdHistory: CmdFn = (state) =>
  ok(state, lines(state.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)));

const cmdLs: CmdFn = (state, args) => {
  const { flags, operands } = flagsAndOperands(args);
  const showAll = flags.includes("a");
  const long = flags.includes("l");
  const target = operands[0];
  const segs = target ? resolveTermPath(state, target) : [...state.cwd];
  const node = segs ? getTermNode(state.root, segs) : null;
  if (!segs || !node) return ok(state, "", [`ls: cannot access '${target}': No such file or directory`]);
  const renderLong = (n: TermNode, name: string) =>
    `${modeToString(n.mode, n.dir)} 1 ${TERM_USER} ${TERM_USER} ${n.dir ? 4096 : (n.content ?? "").length} ${name}`;
  if (!node.dir) {
    if (!canRead(node) && long) return ok(state, "", [`ls: cannot access '${target}': Permission denied`]);
    return ok(state, long ? renderLong(node, node.name) + "\n" : node.name + "\n");
  }
  if (!canRead(node)) return ok(state, "", [`ls: cannot open directory '${target ?? "."}': Permission denied`]);
  let names = [...(node.children?.keys() ?? [])].sort();
  if (!showAll) names = names.filter((n) => !n.startsWith("."));
  if (long) {
    const rows = names.map((n) => renderLong(node.children!.get(n)!, n));
    if (showAll) {
      return ok(state, lines([renderLong(node, "."), renderLong(node, ".."), ...rows]));
    }
    return ok(state, lines(rows));
  }
  const shown = showAll ? [".", "..", ...names] : names;
  return ok(state, shown.length ? shown.join("  ") + "\n" : "");
};

const cmdCd: CmdFn = (state, args) => {
  const target = args[0] ?? "~";
  const segs = resolveTermPath(state, target);
  const node = segs ? getTermNode(state.root, segs) : null;
  if (!segs || !node) return ok(state, "", [`cd: no such file or directory: ${target}`]);
  if (!node.dir) return ok(state, "", [`cd: not a directory: ${target}`]);
  if (!canExec(node)) return ok(state, "", [`cd: permission denied: ${target}`]);
  return ok({ ...state, cwd: segs });
};

const cmdCat: CmdFn = (state, args, stdin) => {
  const { operands } = flagsAndOperands(args);
  if (operands.length === 0) return ok(state, stdin);
  let out = "";
  const errs: string[] = [];
  for (const path of operands) {
    if (path === "-") {
      out += stdin;
      continue;
    }
    const r = readFileArg(state, "cat", path);
    if ("error" in r) errs.push(r.error);
    else out += r.node.content ?? "";
  }
  return ok(state, out, errs);
};

function headTail(which: "head" | "tail"): CmdFn {
  return (state, args, stdin) => {
    let count = 10;
    const operands: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "-n") {
        count = Number.parseInt(args[i + 1] ?? "", 10);
        i++;
      } else if (/^-n\d+$/.test(a)) count = Number.parseInt(a.slice(2), 10);
      else if (/^-\d+$/.test(a)) count = Number.parseInt(a.slice(1), 10);
      else operands.push(a);
    }
    if (!Number.isFinite(count) || count < 0) count = 10;
    let text = stdin;
    if (operands[0]) {
      const r = readFileArg(state, which, operands[0]);
      if ("error" in r) return ok(state, "", [r.error]);
      text = r.node.content ?? "";
    }
    const ls = splitLines(text);
    const picked = which === "head" ? ls.slice(0, count) : ls.slice(Math.max(0, ls.length - count));
    return ok(state, lines(picked));
  };
}

const cmdWc: CmdFn = (state, args, stdin) => {
  const { flags, operands } = flagsAndOperands(args);
  const wantL = flags.includes("l");
  const wantW = flags.includes("w");
  const wantC = flags.includes("c") || flags.includes("m");
  const all = !wantL && !wantW && !wantC;
  const counts = (text: string) => ({
    l: text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0),
    w: text.trim() === "" ? 0 : text.trim().split(/\s+/).length,
    c: text.length,
  });
  const render = (text: string, label?: string) => {
    const n = counts(text);
    const parts: string[] = [];
    if (all || wantL) parts.push(String(n.l).padStart(6));
    if (all || wantW) parts.push(String(n.w).padStart(6));
    if (all || wantC) parts.push(String(n.c).padStart(6));
    return parts.join(" ") + (label ? ` ${label}` : "");
  };
  if (operands.length === 0) return ok(state, render(stdin) + "\n");
  const rows: string[] = [];
  const errs: string[] = [];
  let total = "";
  for (const path of operands) {
    const r = readFileArg(state, "wc", path);
    if ("error" in r) {
      errs.push(r.error);
      continue;
    }
    const text = r.node.content ?? "";
    total += text;
    rows.push(render(text, path));
  }
  if (operands.length > 1 && rows.length) rows.push(render(total, "total"));
  return ok(state, lines(rows), errs);
};

const cmdGrep: CmdFn = (state, args, stdin) => {
  const { flags, operands } = flagsAndOperands(args);
  for (const ch of flags) {
    if (!"ivncr".includes(ch)) return ok(state, "", [`grep: invalid option -- '${ch}' (this shell teaches -i, -v, -n, -c, -r)`]);
  }
  const pattern = operands[0];
  if (pattern === undefined) return ok(state, "", ["grep: missing pattern — usage: grep [-ivnc] [-r] pattern [file...]"]);
  let re: RegExp;
  try {
    re = new RegExp(pattern, flags.includes("i") ? "i" : "");
  } catch {
    return ok(state, "", [`grep: Invalid regular expression: ${pattern}`]);
  }
  const invert = flags.includes("v");
  const countOnly = flags.includes("c");
  const numbered = flags.includes("n");
  const recursive = flags.includes("r");
  const matches = (text: string) => splitLines(text).filter((l) => re.test(l) !== invert);

  const searchText = (text: string, label?: string): string[] => {
    const hits = matches(text);
    if (countOnly) return [`${label ? label + ":" : ""}${hits.length}`];
    return splitLines(text)
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => re.test(l) !== invert)
      .map(({ l, i }) => `${label ? label + ":" : ""}${numbered ? `${i + 1}:` : ""}${l}`);
  };

  const files = operands.slice(1);
  if (files.length === 0) return ok(state, lines(searchText(stdin)));
  const out: string[] = [];
  const errs: string[] = [];
  const multi = files.length > 1 || recursive;
  const walk = (node: TermNode, pathLabel: string) => {
    if (node.dir) {
      if (!canRead(node)) {
        errs.push(`grep: ${pathLabel}: Permission denied`);
        return;
      }
      for (const name of [...(node.children?.keys() ?? [])].sort()) {
        walk(node.children!.get(name)!, `${pathLabel}/${name}`);
      }
    } else {
      if (!canRead(node)) {
        errs.push(`grep: ${pathLabel}: Permission denied`);
        return;
      }
      out.push(...searchText(node.content ?? "", pathLabel));
    }
  };
  for (const path of files) {
    const segs = resolveTermPath(state, path);
    const node = segs ? getTermNode(state.root, segs) : null;
    if (!segs || !node) {
      errs.push(`grep: ${path}: No such file or directory`);
      continue;
    }
    if (node.dir) {
      if (!recursive) {
        errs.push(`grep: ${path}: Is a directory (use -r to search inside it)`);
        continue;
      }
      walk(node, path.replace(/\/$/, ""));
    } else {
      if (!canRead(node)) {
        errs.push(`grep: ${path}: Permission denied`);
        continue;
      }
      out.push(...searchText(node.content ?? "", multi ? path : undefined));
    }
  }
  return ok(state, lines(out), errs);
};

const cmdSort: CmdFn = (state, args, stdin) => {
  const { flags, operands } = flagsAndOperands(args);
  let text = stdin;
  if (operands[0]) {
    const r = readFileArg(state, "sort", operands[0]);
    if ("error" in r) return ok(state, "", [r.error]);
    text = r.node.content ?? "";
  }
  const ls = splitLines(text);
  ls.sort((a, b) => (flags.includes("n") ? parseFloat(a) - parseFloat(b) || a.localeCompare(b) : a.localeCompare(b)));
  if (flags.includes("r")) ls.reverse();
  return ok(state, lines(ls));
};

const cmdUniq: CmdFn = (state, args, stdin) => {
  const { operands } = flagsAndOperands(args);
  let text = stdin;
  if (operands[0]) {
    const r = readFileArg(state, "uniq", operands[0]);
    if ("error" in r) return ok(state, "", [r.error]);
    text = r.node.content ?? "";
  }
  const ls = splitLines(text);
  return ok(state, lines(ls.filter((l, i) => i === 0 || l !== ls[i - 1])));
};

const cmdFind: CmdFn = (state, args) => {
  let startPath = ".";
  let namePattern: string | null = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-name") namePattern = args[++i] ?? null;
    else if (!args[i].startsWith("-")) startPath = args[i];
  }
  const segs = resolveTermPath(state, startPath);
  const node = segs ? getTermNode(state.root, segs) : null;
  if (!segs || !node) return ok(state, "", [`find: '${startPath}': No such file or directory`]);
  const glob = namePattern
    ? new RegExp("^" + namePattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$")
    : null;
  const out: string[] = [];
  const walk = (n: TermNode, label: string) => {
    if (!glob || glob.test(n.name)) out.push(label);
    if (n.dir) {
      for (const name of [...(n.children?.keys() ?? [])].sort()) {
        walk(n.children!.get(name)!, `${label === "/" ? "" : label}/${name}`);
      }
    }
  };
  walk(node, startPath === "." ? "." : startPath.replace(/\/$/, "") || "/");
  return ok(state, lines(out));
};

/** Mutating commands clone the root first, then edit the clone. */
function withClonedRoot(state: TerminalState, fn: (root: TermNode) => string[]): { state: TerminalState; errs: string[] } {
  const root = cloneTermRoot(state.root);
  const errs = fn(root);
  return { state: { ...state, root }, errs };
}

function parentOf(root: TermNode, segs: string[]): { parent: TermNode; name: string } | null {
  if (segs.length === 0) return null;
  const parent = getTermNode(root, segs.slice(0, -1));
  if (!parent || !parent.dir || !parent.children) return null;
  return { parent, name: segs[segs.length - 1] };
}

const cmdTouch: CmdFn = (state, args) => {
  const { operands } = flagsAndOperands(args);
  if (!operands[0]) return ok(state, "", ["touch: missing file name"]);
  const res = withClonedRoot(state, (root) => {
    const errs: string[] = [];
    for (const path of operands) {
      const segs = resolveTermPath(state, path);
      if (!segs || segs.length === 0) {
        errs.push(`touch: cannot touch '${path}'`);
        continue;
      }
      const p = parentOf(root, segs);
      if (!p) {
        errs.push(`touch: cannot touch '${path}': No such file or directory`);
        continue;
      }
      if (!canWrite(p.parent)) {
        errs.push(`touch: cannot touch '${path}': Permission denied`);
        continue;
      }
      if (!p.parent.children!.has(p.name)) p.parent.children!.set(p.name, file(p.name));
    }
    return errs;
  });
  return ok(res.state, "", res.errs);
};

const cmdMkdir: CmdFn = (state, args) => {
  const { flags, operands } = flagsAndOperands(args);
  if (!operands[0]) return ok(state, "", ["mkdir: missing name"]);
  const withParents = flags.includes("p");
  const res = withClonedRoot(state, (root) => {
    const errs: string[] = [];
    for (const path of operands) {
      const segs = resolveTermPath(state, path);
      if (!segs || segs.length === 0) {
        errs.push(`mkdir: cannot create directory '${path}'`);
        continue;
      }
      const existing = getTermNode(root, segs);
      if (existing) {
        if (!(withParents && existing.dir)) errs.push(`mkdir: cannot create directory '${path}': File exists`);
        continue;
      }
      if (withParents) {
        let node = root;
        for (const seg of segs) {
          if (!canWrite(node)) {
            errs.push(`mkdir: cannot create directory '${path}': Permission denied`);
            break;
          }
          let next = node.children!.get(seg);
          if (!next) {
            next = dir(seg, 0o755);
            node.children!.set(seg, next);
          }
          if (!next.dir) {
            errs.push(`mkdir: cannot create directory '${path}': Not a directory`);
            break;
          }
          node = next;
        }
        continue;
      }
      const p = parentOf(root, segs);
      if (!p) {
        errs.push(`mkdir: cannot create directory '${path}': No such file or directory`);
        continue;
      }
      if (!canWrite(p.parent)) {
        errs.push(`mkdir: cannot create directory '${path}': Permission denied`);
        continue;
      }
      p.parent.children!.set(p.name, dir(p.name, 0o755));
    }
    return errs;
  });
  return ok(res.state, "", res.errs);
};

const cmdRm: CmdFn = (state, args) => {
  const { flags, operands } = flagsAndOperands(args);
  if (!operands[0]) return ok(state, "", ["rm: missing operand"]);
  const recursive = flags.includes("r") || flags.includes("R");
  const force = flags.includes("f");
  const res = withClonedRoot(state, (root) => {
    const errs: string[] = [];
    for (const path of operands) {
      const segs = resolveTermPath(state, path);
      if (!segs || segs.length === 0) {
        errs.push("rm: cannot remove '/': permission denied (and in this house, never)");
        continue;
      }
      const p = parentOf(root, segs);
      const node = p?.parent.children?.get(p.name);
      if (!p || !node) {
        if (!force) errs.push(`rm: cannot remove '${path}': No such file or directory`);
        continue;
      }
      if (!canWrite(p.parent)) {
        errs.push(`rm: cannot remove '${path}': Permission denied`);
        continue;
      }
      if (node.dir && !recursive) {
        errs.push(`rm: cannot remove '${path}': Is a directory (use rm -r)`);
        continue;
      }
      if (!node.dir && !canWrite(node) && !force) {
        errs.push(`rm: cannot remove '${path}': the file is write-protected (chmod u+w it, or use rm -f)`);
        continue;
      }
      p.parent.children!.delete(p.name);
    }
    return errs;
  });
  return ok(res.state, "", res.errs);
};

function copyNode(node: TermNode, name: string): TermNode {
  return {
    name,
    dir: node.dir,
    content: node.content,
    mode: node.mode,
    children: node.children ? new Map([...node.children].map(([k, v]) => [k, copyNode(v, k)])) : undefined,
  };
}

const cmdCp: CmdFn = (state, args) => {
  const { flags, operands } = flagsAndOperands(args);
  if (operands.length < 2) return ok(state, "", ["cp: missing source or destination — usage: cp [-r] source dest"]);
  const recursive = flags.includes("r") || flags.includes("R") || flags.includes("a");
  const [srcPath, destPath] = operands;
  const srcSegs = resolveTermPath(state, srcPath);
  const src = srcSegs ? getTermNode(state.root, srcSegs) : null;
  if (!srcSegs || !src) return ok(state, "", [`cp: cannot stat '${srcPath}': No such file or directory`]);
  if (src.dir && !recursive) return ok(state, "", [`cp: -r not specified; omitting directory '${srcPath}'`]);
  if (!src.dir && !canRead(src)) return ok(state, "", [`cp: cannot open '${srcPath}': Permission denied`]);
  const res = withClonedRoot(state, (root) => {
    const destSegs = resolveTermPath(state, destPath);
    if (!destSegs || destSegs.length === 0) return [`cp: cannot copy to '${destPath}'`];
    const destExisting = getTermNode(root, destSegs);
    const finalSegs = destExisting?.dir ? [...destSegs, src.name] : destSegs;
    const p = parentOf(root, finalSegs);
    if (!p) return [`cp: cannot create '${destPath}': No such file or directory`];
    if (!canWrite(p.parent)) return [`cp: cannot create '${destPath}': Permission denied`];
    p.parent.children!.set(p.name, copyNode(src, p.name));
    return [];
  });
  return ok(res.state, "", res.errs);
};

const cmdMv: CmdFn = (state, args) => {
  const { operands } = flagsAndOperands(args);
  if (operands.length < 2) return ok(state, "", ["mv: missing source or destination — usage: mv source dest"]);
  const [srcPath, destPath] = operands;
  const srcSegs = resolveTermPath(state, srcPath);
  const src = srcSegs ? getTermNode(state.root, srcSegs) : null;
  if (!srcSegs || !src || srcSegs.length === 0) return ok(state, "", [`mv: cannot stat '${srcPath}': No such file or directory`]);
  const res = withClonedRoot(state, (root) => {
    const srcP = parentOf(root, srcSegs);
    if (!srcP) return [`mv: cannot move '${srcPath}'`];
    if (!canWrite(srcP.parent)) return [`mv: cannot move '${srcPath}': Permission denied`];
    const destSegs = resolveTermPath(state, destPath);
    if (!destSegs || destSegs.length === 0) return [`mv: cannot move to '${destPath}'`];
    if (destSegs.join("/") === srcSegs.join("/")) return []; // same place: nothing to do
    const destExisting = getTermNode(root, destSegs);
    const finalSegs = destExisting?.dir ? [...destSegs, src.name] : destSegs;
    if (finalSegs.slice(0, srcSegs.length).join("/") === srcSegs.join("/") && finalSegs.length > srcSegs.length) {
      return [`mv: cannot move '${srcPath}' into itself`];
    }
    const destP = parentOf(root, finalSegs);
    if (!destP) return [`mv: cannot move to '${destPath}': No such file or directory`];
    if (!canWrite(destP.parent)) return [`mv: cannot move to '${destPath}': Permission denied`];
    const node = srcP.parent.children!.get(srcP.name)!;
    srcP.parent.children!.delete(srcP.name);
    destP.parent.children!.set(destP.name, { ...node, name: destP.name });
    return [];
  });
  return ok(res.state, "", res.errs);
};

/** Parse an octal (644) or symbolic (u+x, u=rw, a+r, go-w, +x) chmod mode. Returns null on garbage. */
export function parseChmod(mode: string, current: number): number | null {
  if (/^[0-7]{3,4}$/.test(mode)) return parseInt(mode, 8) & 0o777;
  let result = current;
  for (const clause of mode.split(",")) {
    const m = clause.match(/^([ugoa]*)([+-=])([rwx]+)$/);
    if (!m) return null;
    const who = m[1] === "" || m[1].includes("a") ? ["u", "g", "o"] : [...new Set(m[1].split(""))];
    const shifts: Record<string, number> = { u: 6, g: 3, o: 0 };
    let bits = 0;
    for (const ch of m[3]) bits |= { r: 4, w: 2, x: 1 }[ch as "r" | "w" | "x"];
    for (const w of who) {
      const shift = shifts[w];
      if (m[2] === "+") result |= bits << shift;
      else if (m[2] === "-") result &= ~(bits << shift);
      else result = (result & ~(0o7 << shift)) | (bits << shift);
    }
  }
  return result & 0o777;
}

const cmdChmod: CmdFn = (state, args) => {
  const { operands } = flagsAndOperands(args);
  if (operands.length < 2) return ok(state, "", ["chmod: missing operand — usage: chmod <mode> <path>, e.g. chmod 644 file or chmod u+x file"]);
  const [modeArg, ...paths] = operands;
  const res = withClonedRoot(state, (root) => {
    const errs: string[] = [];
    for (const path of paths) {
      const segs = resolveTermPath(state, path);
      const node = segs ? getTermNode(root, segs) : null;
      if (!segs || !node) {
        errs.push(`chmod: cannot access '${path}': No such file or directory`);
        continue;
      }
      const next = parseChmod(modeArg, node.mode);
      if (next === null) {
        errs.push(`chmod: invalid mode: '${modeArg}' — try octal (644) or symbolic (u+x, u=rw)`);
        continue;
      }
      node.mode = next;
    }
    return errs;
  });
  return ok(res.state, "", res.errs);
};

const cmdHelp: CmdFn = (state, args) => {
  const topic = args[0];
  if (topic) {
    const text = COMMAND_HELP[topic];
    if (text) return ok(state, text + "\n");
    return ok(state, "", [`help: no help for '${topic}' — it is not in the training command set`]);
  }
  const list = TERMINAL_COMMANDS.map((c) => `  ${c.padEnd(9)} ${COMMAND_HELP[c].split(" — ")[1] ?? ""}`);
  return ok(state, lines(["The practice command set (help <command> explains any one of them):", ...list]));
};

const COMMANDS: Record<string, CmdFn> = {
  pwd: cmdPwd,
  ls: cmdLs,
  cd: cmdCd,
  cat: cmdCat,
  echo: cmdEcho,
  touch: cmdTouch,
  mkdir: cmdMkdir,
  rm: cmdRm,
  cp: cmdCp,
  mv: cmdMv,
  grep: cmdGrep,
  head: headTail("head"),
  tail: headTail("tail"),
  wc: cmdWc,
  sort: cmdSort,
  uniq: cmdUniq,
  find: cmdFind,
  chmod: cmdChmod,
  history: cmdHistory,
  whoami: cmdWhoami,
  hostname: cmdHostname,
  date: cmdDate,
  env: cmdEnv,
  help: cmdHelp,
  man: (state, args, stdin, now) => cmdHelp(state, args, stdin, now),
  clear: (state) => ({ state, stdout: "", stderr: [], clear: true }),
  exit: (state) =>
    ok(state, "There is no escape hatch — this terminal lives in a browser tab. Close the tab if you must; the filesystem will wait.\n"),
  logout: (state) =>
    ok(state, "There is no escape hatch — this terminal lives in a browser tab. Close the tab if you must; the filesystem will wait.\n"),
  sudo: (state) =>
    ok(
      state,
      "",
      [`${TERM_USER} is not in the sudoers file. This incident will be reported to the ${TERM_HOST} administrator (also ${TERM_USER}).`]
    ),
  true: (state) => ok(state),
  false: (state) => ok(state),
  export: (state) => ok(state), // handled in the stage runner, which owns env writes
  unset: (state) => ok(state), // handled in the stage runner
};

// ---------- the runner ----------

export interface TerminalResult {
  state: TerminalState;
  /** Output lines to print (stdout lines, then stderr lines). */
  output: string[];
  /** Stderr lines only, so callers can style or test them. */
  errors: string[];
  clear?: boolean;
}

function writeRedirect(state: TerminalState, redirect: Redirect, content: string): { state: TerminalState; error?: string } {
  const segs = resolveTermPath(state, redirect.target);
  if (!segs || segs.length === 0) return { state, error: `cannot write to ${redirect.target}` };
  const root = cloneTermRoot(state.root);
  const p = parentOf(root, segs);
  if (!p) return { state, error: `${redirect.target}: No such file or directory` };
  const existing = p.parent.children!.get(p.name);
  if (existing?.dir) return { state, error: `${redirect.target}: Is a directory` };
  if (existing && !canWrite(existing)) return { state, error: `${redirect.target}: Permission denied` };
  if (!existing && !canWrite(p.parent)) return { state, error: `${redirect.target}: Permission denied` };
  const nextContent = redirect.append && existing ? (existing.content ?? "") + content : content;
  p.parent.children!.set(p.name, file(p.name, nextContent, existing?.mode ?? 0o644));
  return { state: { ...state, root } };
}

function runStage(
  state: TerminalState,
  stage: string,
  stdin: string,
  now: Date
): { state: TerminalState; stdout: string; stderr: string[]; clear?: boolean } {
  const tokens = tokenizeStage(stage, state.env);
  if (tokens.length === 0) return { state, stdout: stdin, stderr: [] };
  const { args, redirect } = extractRedirect(tokens);
  if (args.length === 0) {
    // a bare "> file" truncates/creates the file, like a real shell
    if (redirect) {
      const w = writeRedirect(state, redirect, "");
      return { state: w.state, stdout: "", stderr: w.error ? [w.error] : [] };
    }
    return { state, stdout: "", stderr: [] };
  }
  const [cmd, ...rest] = args;

  // NAME=value and export/unset own their env writes here.
  const assign = cmd.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (assign && rest.length === 0) {
    return { state: { ...state, env: { ...state.env, [assign[1]]: assign[2] } }, stdout: "", stderr: [] };
  }
  if (cmd === "export") {
    const env = { ...state.env };
    for (const a of rest) {
      const m = a.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m) env[m[1]] = m[2];
    }
    return { state: { ...state, env }, stdout: "", stderr: [] };
  }
  if (cmd === "unset") {
    const env = { ...state.env };
    for (const a of rest) delete env[a];
    return { state: { ...state, env }, stdout: "", stderr: [] };
  }

  const fn = COMMANDS[cmd];
  if (!fn) {
    return { state, stdout: "", stderr: [`${cmd}: command not found — type 'help' for the practice command set`] };
  }
  const result = fn(state, rest, stdin, now);
  if (redirect) {
    const w = writeRedirect(result.state, redirect, result.stdout);
    return {
      state: w.state,
      stdout: "",
      stderr: [...result.stderr, ...(w.error ? [w.error] : [])],
      clear: result.clear,
    };
  }
  return result;
}

/**
 * Run one full command line (pipes and all) against the state.
 * `now` is injectable so `date` is testable.
 */
export function runTerminalCommand(state: TerminalState, rawLine: string, now: Date = new Date()): TerminalResult {
  const line = rawLine.trim();
  if (!line) return { state, output: [], errors: [] };
  const withHistory: TerminalState = { ...state, history: [...state.history, line] };
  let current = withHistory;
  let stdin = "";
  const errors: string[] = [];
  let clear = false;
  for (const stage of splitPipeline(line)) {
    const r = runStage(current, stage, stdin, now);
    current = r.state;
    stdin = r.stdout;
    errors.push(...r.stderr);
    if (r.clear) clear = true;
  }
  return { state: current, output: [...splitLines(stdin), ...errors], errors, clear };
}

// ---------- tab completion ----------

export interface Completion {
  /** The input line with the completion applied. */
  completed: string;
  /** All candidates for the current token (for display when ambiguous). */
  candidates: string[];
}

export function completeTerminalInput(state: TerminalState, input: string): Completion {
  // complete within the last pipeline stage
  const stages = splitPipeline(input);
  const stageStart = input.length - stages[stages.length - 1].length;
  const stage = stages[stages.length - 1];
  const tokenMatch = stage.match(/^(.*?)(\S*)$/);
  const before = tokenMatch ? tokenMatch[1] : "";
  const partial = tokenMatch ? tokenMatch[2] : "";
  const isFirstToken = before.trim() === "";

  let candidates: string[] = [];
  let replacement = partial;
  if (isFirstToken) {
    candidates = TERMINAL_COMMANDS.filter((c) => c.startsWith(partial));
    replacement = partial;
  } else {
    // path completion: split partial into dir part + name part
    const slash = partial.lastIndexOf("/");
    const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : "";
    const namePart = slash >= 0 ? partial.slice(slash + 1) : partial;
    const dirSegs = resolveTermPath(state, dirPart === "" ? "." : dirPart.replace(/\/$/, "") || "/");
    const dirNode = dirSegs ? getTermNode(state.root, dirSegs) : null;
    if (dirNode?.dir && canRead(dirNode)) {
      candidates = [...(dirNode.children?.keys() ?? [])]
        .filter((n) => n.startsWith(namePart))
        .sort()
        .map((n) => dirPart + n + (dirNode.children!.get(n)!.dir ? "/" : ""));
      replacement = partial;
    }
  }

  if (candidates.length === 0) return { completed: input, candidates: [] };
  if (candidates.length === 1) {
    const done = candidates[0] + (candidates[0].endsWith("/") ? "" : " ");
    return { completed: input.slice(0, stageStart) + before + done, candidates };
  }
  // extend to the longest common prefix when it adds characters
  let prefix = candidates[0];
  for (const c of candidates.slice(1)) {
    let i = 0;
    while (i < prefix.length && prefix[i] === c[i]) i++;
    prefix = prefix.slice(0, i);
  }
  const completed =
    prefix.length > replacement.length ? input.slice(0, stageStart) + before + prefix : input;
  return { completed, candidates };
}

// ---------- missions & tour ----------

export interface TermMission {
  id: string;
  title: string;
  brief: string;
  hint: string;
  check: (state: TerminalState, lastLine: string) => boolean;
}

const inPartyLine = (s: TerminalState) => termCwdPath(s) === "/home/lou/projects/party-line";

export const TERMINAL_MISSIONS: TermMission[] = [
  {
    id: "motd",
    title: "Read the sign on the door",
    brief: "Every real system greets you with a message of the day. Read ours: it lives at /etc/motd.",
    hint: "Type: cat /etc/motd",
    check: (_s, last) => /(^|\|)\s*cat\s+[^|]*motd/.test(last),
  },
  {
    id: "party-line",
    title: "Enter the rehearsal space",
    brief: "Head into the PARTY LINE project folder and look around with a long listing — permissions and all.",
    hint: "Type: cd ~/projects/party-line  then: ls -l",
    check: (s, last) => inPartyLine(s) && /^ls\s+(-[a-z]*l|--long)/.test(last.trim()),
  },
  {
    id: "compose-grep",
    title: "Find the moving parts",
    brief: "The compose file names the images the stack runs. Search it for the image lines instead of reading all of it.",
    hint: "Type: grep image docker-compose.yml  (or pipe it: cat docker-compose.yml | grep image)",
    check: (_s, last) => /grep/.test(last) && /image/.test(last) && /docker-compose/.test(last),
  },
  {
    id: "log-hunt",
    title: "Count the bad minutes",
    brief: "The server log in ~/logs hides its ERROR lines among the INFO. Count them without reading the whole file.",
    hint: "Type: grep -c ERROR ~/logs/server.log",
    check: (_s, last) => /grep/.test(last) && /ERROR/.test(last) && /server\.log/.test(last),
  },
  {
    id: "vault",
    title: "Crack the vault (politely)",
    brief: "vault.txt, back in your home directory, is locked at mode 000 — it refuses even you. Give the owner read permission back, then read it.",
    hint: "Type: cd ~  then: chmod 400 vault.txt  then: cat vault.txt  (u+r works too)",
    check: (s, last) => {
      const node = getTermNode(s.root, ["home", "lou", "vault.txt"]);
      return !!node && (node.mode & 0o400) !== 0 && /cat\s+[^|]*vault\.txt/.test(last);
    },
  },
  {
    id: "leave-a-mark",
    title: "Leave a mark",
    brief: "Make a drills folder at home, start a log in it with one redirect, then APPEND a second line with the double redirect. Overwriting when you meant to append is the classic — feel the difference.",
    hint: "Type: mkdir ~/drills  then: echo first shift > ~/drills/log.txt  then: echo second shift >> ~/drills/log.txt",
    check: (s) => {
      const log = getTermNode(s.root, ["home", "lou", "drills", "log.txt"]);
      if (!log || log.dir) return false;
      return splitLines(log.content ?? "").filter((l) => l.trim().length > 0).length >= 2;
    },
  },
];

export interface TourStep {
  title: string;
  say: string;
  command: string;
}

export const TERMINAL_TOUR: TourStep[] = [
  {
    title: "Where am I?",
    say: "Every session starts somewhere. pwd prints the working directory — the folder the shell is standing in.",
    command: "pwd",
  },
  {
    title: "What's here?",
    say: "ls lists the room. The -l flag shows the long format: permission bits, owner, and size for everything.",
    command: "ls -l",
  },
  {
    title: "Read the welcome",
    say: "cat prints a file. Your readme explains this whole place — worth the ten seconds.",
    command: "cat readme.txt",
  },
  {
    title: "Step into a project",
    say: "cd changes directory. This is the PARTY LINE rehearsal folder — the chat-server blueprint, in practice form.",
    command: "cd projects/party-line",
  },
  {
    title: "Find the moving parts",
    say: "A pipe (|) hands one command's output to the next. Here cat feeds the compose file into grep, which keeps only the image lines.",
    command: "cat docker-compose.yml | grep image",
  },
  {
    title: "Write something",
    say: "echo with > writes text into a file, creating it on the spot. This is how half of all config files are born.",
    command: "echo I rehearsed the install and nobody got hurt > visit.txt",
  },
  {
    title: "Prove it stuck",
    say: "Read it back. Trust, but verify — the shell's whole religion in four words.",
    command: "cat visit.txt",
  },
  {
    title: "Head home",
    say: "~ is home, wherever you've wandered. cd ~ always lands you back here. The missions under the terminal are yours now.",
    command: "cd ~",
  },
];
