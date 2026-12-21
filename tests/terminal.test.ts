import { describe, it, expect } from "vitest";
import { load as loadYaml } from "js-yaml";
import {
  TERMINAL_COMMANDS,
  TERMINAL_MISSIONS,
  TERMINAL_TOUR,
  completeTerminalInput,
  getTermNode,
  initialTerminalState,
  modeToString,
  parseChmod,
  resolveTermPath,
  runTerminalCommand,
  termCwdPath,
  type TerminalState,
} from "@/lib/tools/terminal";
import { TOOLS } from "@/lib/registry";
import { STACKS, getStack } from "@/lib/stacks";

function run(state: TerminalState, line: string, now?: Date) {
  return runTerminalCommand(state, line, now);
}

function runAll(lines: string[], state: TerminalState = initialTerminalState()) {
  let s = state;
  let last = run(s, "");
  for (const line of lines) {
    last = run(s, line);
    s = last.state;
  }
  return { state: s, last };
}

describe("practice terminal engine", () => {
  it("starts at home with a believable tree", () => {
    const s = initialTerminalState();
    expect(termCwdPath(s)).toBe("/home/lou");
    expect(getTermNode(s.root, ["etc", "motd"])?.content).toContain("simulator");
    expect(getTermNode(s.root, ["home", "lou", "projects", "party-line", "docker-compose.yml"])?.dir).toBe(false);
    expect(getTermNode(s.root, ["home", "lou", "vault.txt"])?.mode).toBe(0);
  });

  it("resolves paths: absolute, relative, ~, and .. clamped at root", () => {
    const s = initialTerminalState();
    expect(resolveTermPath(s, "/etc")).toEqual(["etc"]);
    expect(resolveTermPath(s, "~")).toEqual(["home", "lou"]);
    expect(resolveTermPath(s, "~/logs")).toEqual(["home", "lou", "logs"]);
    expect(resolveTermPath(s, "projects/../logs")).toEqual(["home", "lou", "logs"]);
    expect(resolveTermPath(s, "/../../etc")).toEqual(["etc"]);
    expect(resolveTermPath(s, ".")).toEqual(["home", "lou"]);
  });

  it("pwd, whoami, hostname, and a deterministic date", () => {
    const s = initialTerminalState();
    expect(run(s, "pwd").output).toEqual(["/home/lou"]);
    expect(run(s, "whoami").output).toEqual(["lou"]);
    expect(run(s, "hostname").output).toEqual(["practice-box"]);
    const fixed = new Date(Date.UTC(2026, 11, 21, 5, 30, 7));
    expect(run(s, "date", fixed).output).toEqual(["Mon Dec 21 05:30:07 UTC 2026"]);
  });

  it("ls lists, hides dotfiles without -a, and -l shows permission strings", () => {
    const s = initialTerminalState();
    const plain = run(s, "ls").output.join(" ");
    expect(plain).toContain("readme.txt");
    expect(plain).not.toContain(".bashrc");
    expect(run(s, "ls -a").output.join(" ")).toContain(".bashrc");
    const long = run(s, "ls -l").output;
    expect(long.some((l) => l.startsWith("-rw-r--r--") && l.includes("readme.txt"))).toBe(true);
    expect(long.some((l) => l.startsWith("drwxr-xr-x") && l.includes("projects"))).toBe(true);
    expect(long.some((l) => l.startsWith("----------") && l.includes("vault.txt"))).toBe(true);
    expect(modeToString(0o755, true)).toBe("drwxr-xr-x");
    expect(modeToString(0o644, false)).toBe("-rw-r--r--");
    expect(modeToString(0o000, false)).toBe("----------");
  });

  it("cd moves, and errors honestly on files and ghosts", () => {
    const s = initialTerminalState();
    const into = run(s, "cd projects/party-line");
    expect(termCwdPath(into.state)).toBe("/home/lou/projects/party-line");
    expect(run(s, "cd readme.txt").errors[0]).toContain("not a directory");
    expect(run(s, "cd nowhere").errors[0]).toContain("no such file or directory");
    expect(termCwdPath(run(into.state, "cd ~").state)).toBe("/home/lou");
    expect(termCwdPath(run(into.state, "cd ../..").state)).toBe("/home/lou");
  });

  it("the vault refuses cat until chmod restores the read bit", () => {
    const s = initialTerminalState();
    const denied = run(s, "cat vault.txt");
    expect(denied.errors).toEqual(["cat: vault.txt: Permission denied"]);
    expect(denied.output.join(" ")).not.toContain("combination");
    const fixed = run(denied.state, "chmod 400 vault.txt");
    expect(getTermNode(fixed.state.root, ["home", "lou", "vault.txt"])?.mode).toBe(0o400);
    const opened = run(fixed.state, "cat vault.txt");
    expect(opened.errors).toEqual([]);
    expect(opened.output.join(" ")).toContain("mode bits");
    // symbolic mode works too
    const relocked = run(opened.state, "chmod u-r vault.txt");
    expect(getTermNode(relocked.state.root, ["home", "lou", "vault.txt"])?.mode).toBe(0);
    const refixed = run(relocked.state, "chmod u+r vault.txt");
    expect(getTermNode(refixed.state.root, ["home", "lou", "vault.txt"])?.mode).toBe(0o400);
  });

  it("parseChmod handles octal and symbolic forms and rejects garbage", () => {
    expect(parseChmod("644", 0)).toBe(0o644);
    expect(parseChmod("0755", 0)).toBe(0o755);
    expect(parseChmod("u+x", 0o644)).toBe(0o744);
    expect(parseChmod("u=rw", 0o777)).toBe(0o677);
    expect(parseChmod("a+r", 0o000)).toBe(0o444);
    expect(parseChmod("go-w", 0o777)).toBe(0o755);
    expect(parseChmod("banana", 0o644)).toBeNull();
    expect(parseChmod("999", 0o644)).toBeNull();
  });

  it("echo writes with >, appends with >>, and expands $VARIABLES", () => {
    const s = initialTerminalState();
    const { state } = runAll([
      "echo first shift > drills.txt",
      "echo second shift >> drills.txt",
      "echo third shift > other.txt",
    ], s);
    const node = getTermNode(state.root, ["home", "lou", "drills.txt"]);
    expect(node?.content).toBe("first shift\nsecond shift\n");
    const who = run(state, "echo hello $USER from $HOSTNAME");
    expect(who.output).toEqual(["hello lou from practice-box"]);
    const set = run(state, "export MOOD=curious");
    expect(run(set.state, "echo $MOOD").output).toEqual(["curious"]);
    const bare = run(state, "MOOD=bold");
    expect(run(bare.state, "echo $MOOD").output).toEqual(["bold"]);
    const quoted = run(state, "echo 'no $expansion here'");
    expect(quoted.output).toEqual(["no $expansion here"]);
  });

  it("pipes hand output along: grep, wc, sort, uniq, head, tail", () => {
    const s = initialTerminalState();
    const images = run(s, "cat ~/projects/party-line/docker-compose.yml | grep image");
    expect(images.errors).toEqual([]);
    expect(images.output).toHaveLength(3);
    expect(images.output[0]).toContain("postgres:16-alpine");
    const counted = run(s, "grep -c ERROR ~/logs/server.log");
    expect(counted.output).toEqual(["4"]);
    const countedPipe = run(s, "cat ~/logs/server.log | grep ERROR | wc -l");
    expect(countedPipe.output[0]).toContain("4");
    const sorted = run(s, "cat ~/logs/server.log | grep -o ERROR");
    expect(sorted.errors.length).toBeGreaterThan(0); // -o is not in the training set; honest error, no crash
    const su = runAll(["printf-like > /dev/null"], s); // unknown-ish input must not crash the shell
    expect(su.last.errors.length).toBeGreaterThan(0);
    const head = run(s, "head -n 2 ~/logs/server.log");
    expect(head.output).toHaveLength(2);
    expect(head.output[0]).toContain("boot complete");
    const tail = run(s, "tail -n 1 ~/logs/server.log");
    expect(tail.output[0]).toContain("nightly build shift");
    const sortUniq = runAll(
      ["echo banana > fruit.txt", "echo apple >> fruit.txt", "echo banana >> fruit.txt"],
      s
    );
    expect(run(sortUniq.state, "sort fruit.txt | uniq").output).toEqual(["apple", "banana"]);
  });

  it("grep flags behave: -i, -v, -n, -r, and bad patterns error honestly", () => {
    const s = initialTerminalState();
    expect(run(s, "grep -i error ~/logs/server.log").output).toHaveLength(4);
    expect(run(s, "grep -v INFO ~/logs/server.log").output.length).toBeGreaterThan(0);
    expect(run(s, "grep -v INFO ~/logs/server.log").output.every((l) => !l.includes("INFO"))).toBe(true);
    const numbered = run(s, "grep -n ERROR ~/logs/server.log");
    expect(numbered.output[0]).toMatch(/^4:/);
    const recursive = run(s, "grep -r image ~/projects");
    expect(recursive.output.some((l) => l.includes("synapse"))).toBe(true);
    expect(run(s, "grep [ ~/logs/server.log").errors[0]).toContain("Invalid regular expression");
    expect(run(s, "grep ERROR ~/projects").errors[0]).toContain("Is a directory");
  });

  it("wc counts lines, words, and bytes for files and pipes", () => {
    const s = initialTerminalState();
    const direct = run(s, "wc ~/logs/server.log");
    expect(direct.output[0]).toContain("12");
    const onlyLines = run(s, "wc -l ~/logs/server.log");
    expect(onlyLines.output[0].trim().startsWith("12")).toBe(true);
  });

  it("mkdir, touch, cp, mv, and rm — including the permission gates", () => {
    const s = initialTerminalState();
    const built = runAll(
      ["mkdir work", "touch work/draft.txt", "echo body > work/draft.txt", "cp work/draft.txt work/final.txt", "mv work/final.txt work/shipped.txt"],
      s
    );
    expect(getTermNode(built.state.root, ["home", "lou", "work", "shipped.txt"])?.content).toBe("body\n");
    // rm a directory without -r refuses
    expect(run(built.state, "rm work").errors[0]).toContain("Is a directory");
    // rm a write-protected file refuses without -f
    const protectedState = runAll(["echo secret > locked.txt", "chmod 400 locked.txt"], built.state).state;
    expect(run(protectedState, "rm locked.txt").errors[0]).toContain("write-protected");
    const forced = run(protectedState, "rm -f locked.txt");
    expect(getTermNode(forced.state.root, ["home", "lou", "locked.txt"])).toBeNull();
    // rm -r removes the tree
    const gone = run(built.state, "rm -r work");
    expect(getTermNode(gone.state.root, ["home", "lou", "work"])).toBeNull();
    // mkdir -p builds parents
    const deep = run(s, "mkdir -p a/b/c");
    expect(getTermNode(deep.state.root, ["home", "lou", "a", "b", "c"])?.dir).toBe(true);
    // cp -r copies a tree
    const copied = run(s, "cp -r projects backup-projects");
    expect(getTermNode(copied.state.root, ["home", "lou", "backup-projects", "party-line", "README.md"])).not.toBeNull();
    expect(run(s, "cp projects nope").errors[0]).toContain("-r not specified");
  });

  it("history remembers, clear clears, and unknown commands fail in plain English", () => {
    const { state } = runAll(["pwd", "ls", "frobnicate everything"]);
    const hist = run(state, "history");
    expect(hist.output.some((l) => l.includes("frobnicate everything"))).toBe(true);
    const bad = run(state, "frobnicate");
    expect(bad.errors[0]).toContain("command not found");
    expect(run(state, "clear").clear).toBe(true);
    expect(run(state, "sudo make me a sandwich").errors[0]).toContain("not in the sudoers file");
    expect(TERMINAL_COMMANDS).toContain("grep");
    expect(TERMINAL_COMMANDS.length).toBeGreaterThanOrEqual(24);
  });

  it("tab completion completes commands, paths, and directory slashes", () => {
    const s = initialTerminalState();
    expect(completeTerminalInput(s, "gre").completed).toBe("grep ");
    expect(completeTerminalInput(s, "cat read").completed).toBe("cat readme.txt ");
    expect(completeTerminalInput(s, "cd proj").completed).toBe("cd projects/");
    expect(completeTerminalInput(s, "cat projects/party-line/docker").completed).toBe(
      "cat projects/party-line/docker-compose.yml "
    );
    const ambiguous = completeTerminalInput(s, "cat ");
    expect(ambiguous.candidates.length).toBeGreaterThan(1);
    expect(completeTerminalInput(s, "zzz").candidates).toEqual([]);
  });

  it("the guided tour runs clean from a fresh shell and lands back home", () => {
    let s = initialTerminalState();
    for (const step of TERMINAL_TOUR) {
      const r = run(s, step.command);
      expect(r.errors, `tour step "${step.command}"`).toEqual([]);
      s = r.state;
    }
    expect(termCwdPath(s)).toBe("/home/lou");
    expect(getTermNode(s.root, ["home", "lou", "projects", "party-line", "visit.txt"])?.content).toContain("rehearsed the install");
  });

  it("every mission is completable, in order, by its own hint commands", () => {
    const walkthrough: string[][] = [
      ["cat /etc/motd"],
      ["cd ~/projects/party-line", "ls -l"],
      ["grep image docker-compose.yml"],
      ["grep -c ERROR ~/logs/server.log"],
      ["cd ~", "chmod 400 vault.txt", "cat vault.txt"],
      ["mkdir ~/drills", "echo first shift > ~/drills/log.txt", "echo second shift >> ~/drills/log.txt"],
    ];
    let s = initialTerminalState();
    TERMINAL_MISSIONS.forEach((missionDef, i) => {
      let passed = false;
      for (const line of walkthrough[i]) {
        const r = run(s, line);
        s = r.state;
        if (missionDef.check(s, line.trim())) passed = true;
      }
      expect(passed, `mission ${missionDef.id}`).toBe(true);
    });
  });
});

describe("practice terminal registration", () => {
  it("the tool is registered with full search-asset fields", () => {
    const tool = TOOLS.find((t) => t.slug === "practice-terminal");
    expect(tool).toBeTruthy();
    expect(tool?.codename).toBe("COMMAND POST");
    expect(tool?.category).toBe("code-lab");
    expect(tool?.howTo?.length).toBeGreaterThanOrEqual(4);
    expect(tool?.faq?.length).toBeGreaterThanOrEqual(3);
  });

  it("the BREAK GLASS ttyd stack is registered, MIT-licensed, and localhost-bound", () => {
    const stack = getStack("web-terminal");
    expect(stack).toBeTruthy();
    expect(stack?.codename).toBe("BREAK GLASS");
    expect(stack?.license).toContain("MIT");
    expect(stack?.license).toContain("ttyd");
    const parsed = loadYaml(stack!.compose) as { services: Record<string, { ports?: string[] }> };
    expect(Object.keys(parsed.services)).toEqual(["ttyd"]);
    // the safety posture is in the data, not just the prose:
    expect(parsed.services.ttyd.ports).toEqual(["127.0.0.1:7681:7681"]);
    expect(stack!.compose).toContain("--credential");
    expect(stack!.compose).toContain("--writable");
    expect(stack!.compose).toContain("--check-origin");
    expect(stack!.caveats.join(" ")).toContain("NAKED PUBLIC WEB TERMINAL");
    expect(STACKS).toHaveLength(20);
  });
});
