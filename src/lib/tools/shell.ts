// SHELL SCHOOL engine: a tiny simulated filesystem and shell.
// Nothing here touches a real machine — it is a toy Unix that lives
// in memory so learners can break things safely.

export interface FsNode {
  name: string;
  dir: boolean;
  content?: string;
  children?: Map<string, FsNode>;
}

function dir(name: string, children: FsNode[] = []): FsNode {
  return { name, dir: true, children: new Map(children.map((c) => [c.name, c])) };
}

function file(name: string, content = ""): FsNode {
  return { name, dir: false, content };
}

export function initialFilesystem(): FsNode {
  return dir("/", [
    dir("home", [
      dir("cadet", [
        file("welcome.txt", "Welcome to SHELL SCHOOL, cadet.\nYour mission: learn the shell by using it.\nType `help` any time you are lost.\n"),
        file("todo.txt", "1. explore the filesystem\n2. find the hidden file\n3. graduate\n"),
        dir("projects", [
          file("notes.md", "# Field notes\nThe shell rewards the curious.\n"),
          dir("arcade", [file("highscores.txt", "ADA  99900\nGRACE  87400\nLINUS  72000\n")]),
        ]),
        file(".secret", "You found the hidden file. ls -a sees what ls cannot.\n"),
      ]),
    ]),
    dir("etc", [file("hostname", "arcade-01\n"), file("motd", "SHELL SCHOOL training terminal — nothing here is real.\n")]),
    dir("var", [dir("log", [file("training.log", "boot ok\nlogin cadet\nlesson started\n")])]),
  ]);
}

export interface ShellState {
  root: FsNode;
  cwd: string[]; // path segments from root, e.g. ["home", "cadet"]
  history: string[];
}

export function initialShellState(): ShellState {
  return { root: initialFilesystem(), cwd: ["home", "cadet"], history: [] };
}

export function cwdPath(state: ShellState): string {
  return "/" + state.cwd.join("/");
}

export function displayPath(state: ShellState): string {
  const p = cwdPath(state);
  if (p === "/home/cadet") return "~";
  if (p.startsWith("/home/cadet/")) return "~" + p.slice("/home/cadet".length);
  return p;
}

function resolveSegments(state: ShellState, path: string): string[] | null {
  let segs: string[];
  if (path === "~") return ["home", "cadet"];
  if (path.startsWith("~/")) segs = ["home", "cadet"];
  else if (path.startsWith("/")) segs = [];
  else segs = [...state.cwd];
  const parts = path.replace(/^~\//, "").split("/");
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (segs.length === 0) return null;
      segs.pop();
    } else segs.push(part);
  }
  return segs;
}

export function getNode(root: FsNode, segs: string[]): FsNode | null {
  let node = root;
  for (const seg of segs) {
    if (!node.dir || !node.children) return null;
    const next = node.children.get(seg);
    if (!next) return null;
    node = next;
  }
  return node;
}

function cloneRoot(root: FsNode): FsNode {
  const copy = (n: FsNode): FsNode => ({
    name: n.name,
    dir: n.dir,
    content: n.content,
    children: n.children ? new Map([...n.children].map(([k, v]) => [k, copy(v)])) : undefined,
  });
  return copy(root);
}

export interface ShellResult {
  state: ShellState;
  output: string[];
  clear?: boolean;
}

const HELP = [
  "Available commands:",
  "  pwd            print the current directory",
  "  ls [-a] [-l]   list files (try -a for hidden ones)",
  "  cd <dir>       change directory (.. goes up, ~ goes home)",
  "  cat <file>     print a file's contents",
  "  echo <text>    print text — or: echo <text> > file.txt to write it",
  "  mkdir <dir>    create a directory",
  "  touch <file>   create an empty file",
  "  rm <file>      delete a file (rm -r deletes a directory)",
  "  whoami         who are you?",
  "  clear          wipe the terminal",
  "  help           this list",
];

function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

export function runCommand(state: ShellState, rawLine: string): ShellResult {
  const line = rawLine.trim();
  const withHistory = { ...state, history: [...state.history, line] };
  if (!line) return { state: withHistory, output: [] };
  const tokens = tokenize(line);
  const cmd = tokens[0];
  const args = tokens.slice(1);
  const out = (output: string[], next: ShellState = withHistory): ShellResult => ({ state: next, output });

  switch (cmd) {
    case "help":
      return out(HELP);
    case "whoami":
      return out(["cadet"]);
    case "clear":
      return { state: withHistory, output: [], clear: true };
    case "pwd":
      return out([cwdPath(state)]);
    case "ls": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const target = args.find((a) => !a.startsWith("-"));
      const segs = target ? resolveSegments(state, target) : [...state.cwd];
      if (segs === null) return out([`ls: cannot access '${target}': No such file or directory`]);
      const node = getNode(state.root, segs);
      if (!node) return out([`ls: cannot access '${target}': No such file or directory`]);
      if (!node.dir) return out([node.name]);
      const names = [...(node.children?.keys() ?? [])].sort();
      const visible = flags.includes("a") ? names : names.filter((n) => !n.startsWith("."));
      if (flags.includes("l")) {
        return out(
          visible.map((n) => {
            const child = node.children!.get(n)!;
            return child.dir ? `drwxr-xr-x  cadet  ${n}/` : `-rw-r--r--  cadet  ${n}`;
          })
        );
      }
      return out([visible.map((n) => (node.children!.get(n)!.dir ? n + "/" : n)).join("  ") || ""]);
    }
    case "cd": {
      const target = args[0] ?? "~";
      const segs = resolveSegments(state, target);
      if (segs === null) return out([`cd: no such file or directory: ${target}`]);
      const node = getNode(state.root, segs);
      if (!node) return out([`cd: no such file or directory: ${target}`]);
      if (!node.dir) return out([`cd: not a directory: ${target}`]);
      return out([], { ...withHistory, cwd: segs });
    }
    case "cat": {
      const target = args[0];
      if (!target) return out(["cat: missing file name"]);
      const segs = resolveSegments(state, target);
      const node = segs ? getNode(state.root, segs) : null;
      if (!node) return out([`cat: ${target}: No such file or directory`]);
      if (node.dir) return out([`cat: ${target}: Is a directory`]);
      return out((node.content ?? "").replace(/\n$/, "").split("\n"));
    }
    case "echo": {
      const gt = rawLine.indexOf(">");
      if (gt > 0) {
        const text = rawLine.slice(rawLine.indexOf("echo") + 4, gt).trim().replace(/^["']|["']$/g, "");
        const target = rawLine.slice(gt + 1).trim();
        const segs = resolveSegments(state, target);
        if (!segs || segs.length === 0) return out([`echo: cannot write to ${target}`]);
        const root = cloneRoot(state.root);
        const parent = getNode(root, segs.slice(0, -1));
        if (!parent?.dir || !parent.children) return out([`echo: ${target}: No such file or directory`]);
        const name = segs[segs.length - 1];
        parent.children.set(name, file(name, text + "\n"));
        return out([], { ...withHistory, root });
      }
      return out([args.join(" ")]);
    }
    case "mkdir": {
      const target = args[0];
      if (!target) return out(["mkdir: missing name"]);
      const segs = resolveSegments(state, target);
      if (!segs || segs.length === 0) return out([`mkdir: cannot create directory '${target}'`]);
      const root = cloneRoot(state.root);
      const parent = getNode(root, segs.slice(0, -1));
      if (!parent?.dir || !parent.children) return out([`mkdir: cannot create directory '${target}': No such file or directory`]);
      const name = segs[segs.length - 1];
      if (parent.children.has(name)) return out([`mkdir: cannot create directory '${target}': File exists`]);
      parent.children.set(name, dir(name));
      return out([], { ...withHistory, root });
    }
    case "touch": {
      const target = args[0];
      if (!target) return out(["touch: missing name"]);
      const segs = resolveSegments(state, target);
      if (!segs || segs.length === 0) return out([`touch: cannot touch '${target}'`]);
      const root = cloneRoot(state.root);
      const parent = getNode(root, segs.slice(0, -1));
      if (!parent?.dir || !parent.children) return out([`touch: cannot touch '${target}': No such file or directory`]);
      const name = segs[segs.length - 1];
      if (!parent.children.has(name)) parent.children.set(name, file(name));
      return out([], { ...withHistory, root });
    }
    case "rm": {
      const recursive = args.some((a) => a.startsWith("-") && a.includes("r"));
      const target = args.find((a) => !a.startsWith("-"));
      if (!target) return out(["rm: missing operand"]);
      const segs = resolveSegments(state, target);
      if (!segs || segs.length === 0) return out(["rm: cannot remove '/': permission denied (nice try)"]);
      const root = cloneRoot(state.root);
      const parent = getNode(root, segs.slice(0, -1));
      const name = segs[segs.length - 1];
      const node = parent?.children?.get(name);
      if (!parent?.dir || !node) return out([`rm: cannot remove '${target}': No such file or directory`]);
      if (node.dir && !recursive) return out([`rm: cannot remove '${target}': Is a directory (use rm -r)`]);
      parent.children!.delete(name);
      return out([], { ...withHistory, root });
    }
    default:
      return out([`${cmd}: command not found — type 'help' for the training command set`]);
  }
}
