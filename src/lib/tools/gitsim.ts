// Visual Git Simulator model: a tiny in-memory commit graph with
// branches, checkout, and three-way-ish merges (fast-forward when
// possible, a real merge commit when branches have diverged).

export interface GitCommit {
  id: number;
  message: string;
  parents: number[];
  branch: string;
  lane: number;
}

export interface GitState {
  commits: GitCommit[];
  branches: Record<string, number>; // branch name -> tip commit id
  branchLanes: Record<string, number>;
  head: string; // current branch name
  nextId: number;
  nextLane: number;
}

export function initialGitState(): GitState {
  const first: GitCommit = { id: 1, message: "Initial commit", parents: [], branch: "main", lane: 0 };
  return {
    commits: [first],
    branches: { main: 1 },
    branchLanes: { main: 0 },
    head: "main",
    nextId: 2,
    nextLane: 1,
  };
}

export function gitCommit(state: GitState, message: string): GitState {
  const tip = state.branches[state.head];
  const commit: GitCommit = {
    id: state.nextId,
    message: message.trim() || `Commit ${state.nextId}`,
    parents: [tip],
    branch: state.head,
    lane: state.branchLanes[state.head],
  };
  return {
    ...state,
    commits: [...state.commits, commit],
    branches: { ...state.branches, [state.head]: commit.id },
    nextId: state.nextId + 1,
  };
}

export function gitBranch(state: GitState, name: string): { state: GitState; error?: string } {
  const clean = name.trim();
  if (!clean) return { state, error: "Branch name cannot be empty." };
  if (!/^[A-Za-z0-9._/-]+$/.test(clean)) return { state, error: "Branch names use letters, numbers, dots, dashes, slashes." };
  if (state.branches[clean] !== undefined) return { state, error: `Branch "${clean}" already exists.` };
  return {
    state: {
      ...state,
      branches: { ...state.branches, [clean]: state.branches[state.head] },
      branchLanes: { ...state.branchLanes, [clean]: state.nextLane },
      nextLane: state.nextLane + 1,
    },
  };
}

export function gitCheckout(state: GitState, name: string): { state: GitState; error?: string } {
  const clean = name.trim();
  if (state.branches[clean] === undefined) return { state, error: `Branch "${clean}" does not exist yet — create it first.` };
  return { state: { ...state, head: clean } };
}

function isAncestor(state: GitState, ancestor: number, descendant: number): boolean {
  const byId = new Map(state.commits.map((c) => [c.id, c]));
  const stack = [descendant];
  const seen = new Set<number>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === ancestor) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const commit = byId.get(id);
    if (commit) stack.push(...commit.parents);
  }
  return false;
}

export interface MergeResult {
  state: GitState;
  error?: string;
  note?: string;
}

export function gitMerge(state: GitState, name: string): MergeResult {
  const clean = name.trim();
  const sourceTip = state.branches[clean];
  if (sourceTip === undefined) return { state, error: `Branch "${clean}" does not exist.` };
  if (clean === state.head) return { state, error: "You cannot merge a branch into itself." };
  const headTip = state.branches[state.head];

  if (sourceTip === headTip || isAncestor(state, sourceTip, headTip)) {
    return { state, note: `Already up to date — ${clean} is fully contained in ${state.head}.` };
  }
  if (isAncestor(state, headTip, sourceTip)) {
    // Fast-forward: just move the branch pointer.
    return {
      state: { ...state, branches: { ...state.branches, [state.head]: sourceTip } },
      note: `Fast-forward: ${state.head} moved to the tip of ${clean} (no merge commit needed).`,
    };
  }
  const commit: GitCommit = {
    id: state.nextId,
    message: `Merge branch '${clean}' into ${state.head}`,
    parents: [headTip, sourceTip],
    branch: state.head,
    lane: state.branchLanes[state.head],
  };
  return {
    state: {
      ...state,
      commits: [...state.commits, commit],
      branches: { ...state.branches, [state.head]: commit.id },
      nextId: state.nextId + 1,
    },
    note: `Merge commit created — the branches had diverged, so Git tied them together with a commit that has two parents.`,
  };
}

/** Parse a typed "git ..." line into an action. Returns null for unknown commands. */
export type GitCommand =
  | { kind: "commit"; message: string }
  | { kind: "branch"; name: string }
  | { kind: "checkout"; name: string }
  | { kind: "merge"; name: string }
  | { kind: "reset" }
  | { kind: "help" };

export function parseGitCommand(line: string): GitCommand | null {
  const t = line.trim().replace(/^git\s+/, "");
  let m = t.match(/^commit\s+-m\s+"([^"]*)"$/) || t.match(/^commit\s+-m\s+'([^']*)'$/) || t.match(/^commit\s+-m\s+(.+)$/);
  if (m) return { kind: "commit", message: m[1] };
  m = t.match(/^branch\s+(\S+)$/);
  if (m) return { kind: "branch", name: m[1] };
  m = t.match(/^checkout\s+(?:-b\s+)?(\S+)$/);
  if (m) return { kind: "checkout", name: m[1] };
  if (/^switch\s+/.test(t)) {
    const name = t.replace(/^switch\s+(?:-c\s+)?/, "").trim();
    if (name) return { kind: "checkout", name };
    return null;
  }
  m = t.match(/^merge\s+(\S+)$/);
  if (m) return { kind: "merge", name: m[1] };
  if (t === "reset" || t === "init") return { kind: "reset" };
  if (t === "help") return { kind: "help" };
  return null;
}
