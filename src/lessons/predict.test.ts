import { describe, expect, it } from "vitest";
import { predictAt } from "../engine/ask";
import type { Ask, Step } from "../engine/types";
import { byCodePoint, leftRight, pickValue, spaced, yesNo } from "./askkit";
import { placed, type SortState } from "./sortkit";
import { run } from "./testkit";
import bubble from "./bubble-sort";
import selection from "./selection-sort";
import insertion from "./insertion-sort";
import merge from "./merge-sort";
import quick from "./quick-sort";
import counting from "./counting-sort";
import { changedCell, type DPState } from "./dpkit";
import fibonacci from "./fibonacci";
import stairs from "./climbing-stairs";
import coinChange from "./coin-change";
import knapsack from "./knapsack";
import lcs from "./lcs";
import editDistance from "./edit-distance";
import bits from "./bit-manipulation";
import greedy from "./greedy-intervals";
import type { KnapState } from "./knapsack/generate";
import { flagged, neighboursOf, rootIn } from "./graphkit";
import representations from "./representations";
import bfs from "./bfs";
import dfs from "./dfs";
import topo from "./topological-sort";
import dijkstra from "./dijkstra";
import unionFind from "./union-find";
import mst from "./kruskal-and-prim";
import type { RepState } from "./representations/generate";
import type { BfsState } from "./bfs/generate";
import type { DfsState } from "./dfs/generate";
import type { TopoState } from "./topological-sort/generate";
import type { DijkstraState } from "./dijkstra/generate";
import type { UfState } from "./union-find/generate";
import type { MstState } from "./kruskal-and-prim/generate";
import { activeNode, childrenOf, stripAt, trieFind, type TreeState } from "./treekit";
import traversals from "./tree-traversals";
import bst from "./bst";
import avl from "./avl-rotations";
import heap from "./binary-heap";
import heapSort from "./heap-sort";
import trie from "./trie";
import autocomplete from "./autocomplete";
import segment from "./segment-tree";
import type { TravState } from "./tree-traversals/generate";
import type { BstState } from "./bst/generate";
import type { AvlState } from "./avl-rotations/generate";
import type { HeapState } from "./binary-heap/generate";
import type { HsState } from "./heap-sort/generate";
import type { TrieState } from "./trie/generate";
import type { AcState } from "./autocomplete/generate";
import type { SegState } from "./segment-tree/generate";
import linearSearch from "./linear-search";
import binarySearch from "./binary-search";
import twoPointers from "./two-pointers";
import slidingWindow from "./sliding-window";
import prefixSums from "./prefix-sums";
import twoSum from "./frequency-map-and-two-sum";
import fastSlow from "./fast-and-slow-pointers";
import arrays from "./arrays";
import strings from "./strings";
import bigO from "./big-o-by-counting";
import type { LinearState } from "./linear-search/generate";
import type { BinaryState } from "./binary-search/generate";
import type { TwoPtrState } from "./two-pointers/generate";
import type { WindowState } from "./sliding-window/generate";
import type { PrefixState } from "./prefix-sums/generate";
import type { FmState } from "./frequency-map-and-two-sum/generate";
import type { FsState } from "./fast-and-slow-pointers/generate";
import type { ArrayState } from "./arrays/generate";
import type { StringState } from "./strings/generate";
import type { BigOState } from "./big-o-by-counting/generate";
import sll from "./singly-linked-list";
import dll from "./doubly-linked-list";
import stack from "./stack";
import queue from "./queue";
import deque from "./deque";
import chaining from "./hash-table-chaining";
import openAddressing from "./open-addressing";
import type { SllState } from "./singly-linked-list/generate";
import type { DllState } from "./doubly-linked-list/generate";
import type { StackState } from "./stack/generate";
import type { QueueState } from "./queue/generate";
import type { DequeState } from "./deque/generate";
import type { ChainState } from "./hash-table-chaining/generate";
import type { OaState } from "./open-addressing/generate";
import callStack from "./call-stack";
import backtracking from "./backtracking";
import nQueens from "./n-queens";
import type { CallStackState } from "./call-stack/generate";
import type { SubsetsState } from "./backtracking/generate";
import type { QueensState } from "./n-queens/generate";

type AnyL = Parameters<typeof run>[0];

/** Every question of a run, with the index of the move it asks about. */
function asks<S>(lesson: AnyL, text: string): { i: number; ask: Ask; steps: Step<S>[] }[] {
  const steps = run(lesson, text) as Step<S>[];
  return steps.flatMap((_, i) => { const ask = predictAt(lesson, steps, i); return ask ? [{ i, ask, steps }] : []; });
}
const picked = (a: Ask) => a.options[a.answer];

describe("askkit", () => {
  it("yesNo puts Yes first and answers from the truth", () => {
    expect(yesNo("q?", true, "w")).toEqual({ q: "q?", options: ["Yes", "No"], answer: 0, why: "w" });
    expect(yesNo("q?", false, "w")!.answer).toBe(1);
  });
  it("leftRight puts Left first", () => {
    expect(leftRight("q?", "right", "w")).toEqual({ q: "q?", options: ["Left", "Right"], answer: 1, why: "w" });
  });
  it("pickValue takes the first 3 distinct others from the pool", () => {
    const a = pickValue("q?", 5, [5, 2, 2, 9, 7, 1], "w")!;
    expect(a.options).toEqual(["2", "5", "7", "9"]);
    expect(picked(a)).toBe("5");
  });
  it("pickValue gives null when the pool has nothing else", () => {
    expect(pickValue("q?", 5, [5, 5], "w")).toBeNull();
  });
  it("spaced keeps asked moves at least gap apart and never asks into the recap", () => {
    const steps = Array.from({ length: 12 }, (_, k) => ({ kind: k === 11 ? "recap" : "check" }) as Step<null>);
    const build = () => yesNo("q?", true, "w");
    const hit = steps.map((_, i) => (spaced(steps, i, 3, build) ? i : -1)).filter((i) => i >= 0);
    expect(hit).toEqual([1, 4, 7]);
    // A move whose build returns null does not use up a slot.
    const odd = steps.map((_, i) => (spaced(steps, i, 2, (c) => (steps.indexOf(c) % 2 ? null : build())) ? i : -1)).filter((i) => i >= 0);
    expect(odd).toEqual([2, 4, 6, 8]);
  });
});

describe("sortkit predict helpers", () => {
  it("placed finds the one cell newly in done", () => {
    const s = (done: number[]): SortState => ({ a: [1, 2, 3], marks: {}, done, ptrs: [], compares: 0, swaps: 0 });
    expect(placed(s([0]), s([0, 2]))).toEqual({ row: "a", at: 2, v: 3 });
    expect(placed(s([]), s([0, 1]))).toBeNull();
  });

  it("bubble sort asks Yes before 3, 1 swap and No before 1, 3", () => {
    const yes = asks<SortState>(bubble, "3 1");
    expect(yes.length).toBeGreaterThan(0);
    expect(picked(yes[0].ask)).toBe("Yes");
    const no = asks<SortState>(bubble, "1 3");
    expect(picked(no[0].ask)).toBe("No");
  });

  it("bubble, selection and insertion answer Yes exactly when the trace moves after the compare", () => {
    for (const [lesson, text] of [[bubble, "6 5 4 3 2 1"], [bubble, "5 1 4 2 8"], [selection, "5 1 4 2 8"], [selection, "3 1 3 2"], [insertion, "5 1 4 2 8"]] as const) {
      for (const { i, ask, steps } of asks<SortState>(lesson, text)) {
        if (steps[i + 1].kind !== "check") continue;
        expect(picked(ask) === "Yes", `${lesson.id} ${text} ${i}`).toBe(steps[i + 2].kind === "move");
      }
    }
  });

  it("selection's placement answer is the value that lands in the position", () => {
    const placements = asks<SortState>(selection, "6 5 4 3 2 1").filter(({ i, steps }) => steps[i + 1].kind !== "check");
    expect(placements.length).toBeGreaterThan(0);
    for (const { i, ask, steps } of placements) {
      const p = placed(steps[i].state, steps[i + 1].state)!;
      expect(Number(picked(ask))).toBe(steps[i + 1].state.a[p.at]);
    }
  });

  it("merge sort's leftover answer is the value written into tmp", () => {
    const all = asks<SortState>(merge, "5 1 4 2 8 3");
    expect(all.length).toBeGreaterThan(0);
    for (const { i, ask, steps } of all) {
      const before = steps[i].state.aux ?? [], after = steps[i + 1].state.aux ?? [];
      const k = after.findIndex((v, q) => v !== null && (before[q] ?? null) === null);
      expect(Number(picked(ask))).toBe(after[k]);
    }
  });

  it("quick sort answers the compare from the trace and the pivot index from the found cell", () => {
    for (const text of ["5 1 4 2 8 3", "1 2 3 4 5", "3 1 3 2"]) {
      for (const { i, ask, steps } of asks<SortState>(quick, text)) {
        const next = steps[i + 1];
        if (next.kind === "check") expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.notes["qs.cmp"].endsWith("yes"));
        else expect(next.state.marks[Number(picked(ask))]).toBe("found");
      }
    }
  });

  it("counting sort's answer is the value written next", () => {
    for (const { i, ask, steps } of asks<SortState>(counting, "2 0 2 1 2 0 1 2")) {
      const p = placed(steps[i].state, steps[i + 1].state)!;
      expect(Number(picked(ask))).toBe(steps[i + 1].state.a[p.at]);
    }
  });

  it("every sort survives a 2-element input", () => {
    for (const lesson of [bubble, selection, insertion, merge, quick, counting]) {
      for (const text of ["3 1", "1 3", "2 2"]) expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

describe("dpkit predict helpers", () => {
  const row = (vs: (number | string)[]): DPState => ({ kind: "row", cells: vs.map((v) => ({ v })) }) as DPState;

  it("changedCell finds the one cell that changed", () => {
    expect(changedCell(row([1, "_", "_"]), row([1, 2, "_"]))).toEqual({ r: 0, c: 1, v: 2 });
    expect(changedCell(row([1, 2]), row([1, 2]))).toBeNull();
    expect(changedCell(row([1, "_", "_"]), row([1, 2, 3]))).toBeNull();
  });

  it("knapsack's cell answer is the value written into next.state.grid, and the true best", () => {
    const text = "items 1:1, 2:3 cap 5";
    const all = asks<KnapState>(knapsack, text);
    expect(all.length).toBeGreaterThan(0);
    const items = [{ w: 1, v: 1 }, { w: 2, v: 3 }];
    for (const { i, ask, steps } of all) {
      const cell = changedCell(steps[i].state, steps[i + 1].state)!;
      const grid = (steps[i + 1].state as Extract<DPState, { kind: "grid" }>).grid;
      expect(Number(picked(ask))).toBe(grid[cell.r][cell.c].v);
      // Independent check: the 0/1 knapsack recurrence from the row above.
      const up = (c: number) => Number(grid[cell.r - 1][c].v);
      const it = items[cell.r - 1];
      const best = it.w <= cell.c ? Math.max(up(cell.c), up(cell.c - it.w) + it.v) : up(cell.c);
      expect(Number(picked(ask))).toBe(best);
    }
  });

  it("fibonacci's call outcome follows the next step's kind", () => {
    for (const { i, ask, steps } of asks<any>(fibonacci, "6")) {
      const next = steps[i + 1];
      const a = picked(ask);
      if (a === "It is a base case") expect(next.kind).toBe("check");
      else if (a === "It reads the memo") expect(next.kind).toBe("found");
      else if (a.startsWith("It calls")) expect(next.state.op).toMatch(/^call fib/);
      else expect(Number(a)).toBe(changedCell(steps[i].state, next.state)!.v);
    }
  });

  it("climbing-stairs, lcs and edit-distance answer with the written cell", () => {
    for (const [lesson, text] of [[stairs, "10"], [lcs, "AGCAT GAC"], [lcs, "ABCDEF ABCDEF"], [editDistance, "horse ros"], [editDistance, "ros horse"]] as const) {
      const all = asks<DPState>(lesson, text);
      expect(all.length, `${lesson.id}`).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) expect(Number(picked(ask)), `${lesson.id} ${i}`).toBe(changedCell(steps[i].state, steps[i + 1].state)!.v);
    }
  });

  it("coin-change answers Yes exactly when the next step improves dp, and names the coin used", () => {
    for (const text of ["coins 1 3 4, amount 6", "coins 1 2 5, amount 11"]) {
      for (const { i, ask, steps } of asks<any>(coinChange, text)) {
        const next = steps[i + 1];
        if (next.kind === "found") expect(Number(picked(ask))).toBe(next.state.picked[next.state.picked.length - 1]);
        else expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.kind === "add");
      }
    }
  });

  it("bit-manipulation's answer is the next step's result", () => {
    for (const text of ["13 & 6, 13 | 6, 13 ^ 6, 13 << 1, 13 >> 2, count 13, pow2 16", "200 << 1, 200 << 3, 200 >> 3, 255 >> 7", "pow2 16, pow2 12, pow2 0, pow2 1"]) {
      const all = asks<any>(bits, text);
      expect(all.length).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const next = steps[i + 1], a = picked(ask);
        if (a === "Yes" || a === "No") expect(String(a === "Yes")).toBe(next.state.res);
        else if (next.kind === "remove") expect(Number(a)).toBe(next.state.value);
        else expect(a).toBe(next.state.res);
      }
    }
  });

  it("greedy-intervals answers Yes exactly when the interval is taken", () => {
    for (const text of ["1-3, 2-5, 4-7, 1-8, 5-9, 8-10", "1-5, 2-6, 3-7, 4-8"]) {
      for (const { i, ask, steps } of asks<any>(greedy, text)) expect(picked(ask) === "Yes", `${text} ${i}`).toBe(steps[i + 1].kind === "add");
    }
  });

  it("every DP lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [[fibonacci, "0"], [fibonacci, "1"], [stairs, "1"], [stairs, "2"], [coinChange, "coins 2, amount 1"], [knapsack, "items 1:1 cap 1"], [lcs, "A B"], [editDistance, "- a"], [bits, "count 0"], [greedy, "1-2"]] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

/** The default text and every preset of a lesson. */
const allTexts = (l: AnyL) => [l.defaultText, ...l.presets.map((p) => p.text)];

describe("graphkit predict helpers", () => {
  it("rootIn follows parent links to the root", () => {
    expect(rootIn({ A: "A", B: "A", C: "B" }, "C")).toBe("A");
    expect(rootIn({ A: "A" }, "A")).toBe("A");
  });

  it("dijkstra answers Yes exactly when the next step is an add, and dist really drops", () => {
    for (const text of allTexts(dijkstra)) {
      const all = asks<DijkstraState>(dijkstra, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const next = steps[i + 1], x = flagged(next.state, "next")!;
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.kind === "add");
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.state.dist[x] < steps[i].state.dist[x]);
      }
    }
  });

  it("bfs answers new-node questions from the next step's kind and the queue question with the node taken", () => {
    for (const text of allTexts(bfs)) {
      for (const { i, ask, steps } of asks<BfsState>(bfs, text)) {
        const next = steps[i + 1], a = picked(ask);
        if (a === "Yes" || a === "No") expect(a === "Yes", `${text} ${i}`).toBe(next.kind === "add");
        else {
          expect(next.kind).toBe("remove");
          expect(a).toBe(flagged(next.state, "here"));
          expect(a).toBe(steps[i].state.queue[0]);
        }
      }
    }
  });

  it("dfs visits the node the next step adds, and backs up to the caller", () => {
    for (const text of allTexts(dfs)) {
      const all = asks<DfsState>(dfs, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const next = steps[i + 1], a = picked(ask);
        const visit = /^Visit (\w)$/.exec(a), back = /^Back up to (\w)$/.exec(a);
        if (visit) {
          expect(next.kind).toBe("add");
          expect(next.state.order[next.state.order.length - 1]).toBe(visit[1]);
          // The visited node is a neighbour of the node the search was at.
          expect(neighboursOf(steps[i].state, steps[i].state.stack[steps[i].state.stack.length - 1])).toContain(visit[1]);
        } else {
          expect(back, a).not.toBeNull();
          expect(next.kind).toBe("remove");
          // Independent: the search backs up to the node that called dfs on the finished node.
          const top = next.state.stack[next.state.stack.length - 1];
          expect(ask.q).toContain(`at ${top}.`);
          const called = steps.find((s) => s.kind === "add" && s.state.order[s.state.order.length - 1] === top)!;
          expect(called.state.stack[called.state.stack.length - 2]).toBe(back![1]);
        }
      }
    }
  });

  it("topological sort places the next node in the order and frees a node exactly when its in-degree hits 0", () => {
    for (const text of allTexts(topo)) {
      for (const { i, ask, steps } of asks<TopoState>(topo, text)) {
        const next = steps[i + 1], a = picked(ask);
        if (a === "Yes" || a === "No") {
          expect(a === "Yes", `${text} ${i}`).toBe(next.kind === "add");
          expect(a === "Yes").toBe(next.state.indeg[flagged(next.state, "next")!] === 0);
        } else {
          expect(next.kind).toBe("remove");
          expect(next.state.order[next.state.order.length - 1]).toBe(a);
          expect(steps[i].state.indeg[a]).toBe(0);
        }
      }
    }
  });

  it("union-find answers from the outcome step and follows union by size", () => {
    for (const text of allTexts(unionFind)) {
      const all = asks<UfState>(unionFind, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const cur = steps[i], next = steps[i + 1], a = picked(ask);
        if (next.op!.startsWith("connected")) expect(a === "Yes", `${text} ${i}`).toBe(next.kind === "found");
        else if (a === "Nothing: already joined") expect(next.kind).toBe("check");
        else {
          const [, x, y] = /^Hang (\w) under (\w)$/.exec(a)!;
          expect(next.kind).toBe("add");
          expect(next.state.parent[x]).toBe(y);
          expect(cur.state.size[x]).toBeLessThanOrEqual(cur.state.size[y]);
        }
      }
    }
  });

  it("kruskal answers Yes exactly when the edge is taken; prim names the node the next step adds", () => {
    for (const text of allTexts(mst)) {
      const all = asks<MstState>(mst, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const next = steps[i + 1], a = picked(ask);
        if (next.op === "kruskal()") expect(a === "Yes", `${text} ${i}`).toBe(next.kind === "add");
        else {
          expect(next.kind).toBe("add");
          expect(next.state.kept[next.state.kept.length - 1]).toContain(a);
          expect(steps[i].state.nodes.find((n) => n.v === a)!.state).toBeUndefined();
        }
      }
    }
  });

  it("representations answers with the far end's new list and the entry the walk reads", () => {
    for (const text of allTexts(representations)) {
      for (const { i, ask, steps } of asks<RepState>(representations, text)) {
        const next = steps[i + 1], a = picked(ask);
        if (next.kind === "add") {
          const [, u, v] = /^addEdge\((\w),(\w)\)$/.exec(next.op!)!;
          expect(a).toBe(`[${next.state.lists[v].join(", ")}]`);
          expect(next.state.lists[v][next.state.lists[v].length - 1]).toBe(u);
        } else expect(a).toBe(flagged(next.state, "next"));
      }
    }
  });

  it("representations never offers a list that holds its own node, and keeps the truth off a fixed slot", () => {
    for (const text of [...allTexts(representations), "A-B", "A-B, A-C"]) {
      for (const { i, ask, steps } of asks<RepState>(representations, text)) {
        const next = steps[i + 1];
        if (next.kind !== "add") continue;
        const [, , v] = /^addEdge\((\w),(\w)\)$/.exec(next.op!)!;
        for (const o of ask.options) expect(o.slice(1, -1).split(", "), `${text} ${i}: ${o}`).not.toContain(v);
      }
    }
    // A-B on an empty list: the truth [A] is not the first slot once a two-entry distractor sorts ahead of it.
    const first = asks<RepState>(representations, "A-B, A-C").find(({ i, steps }) => steps[i + 1].kind === "add")!;
    expect(first.ask.options[0]).not.toBe(picked(first.ask));
  });

  it("union-find sorts its two links by code point, like pickSorted", () => {
    expect(["Hang a under B", "Hang B under a"].sort(byCodePoint)).toEqual(["Hang B under a", "Hang a under B"]);
    for (const text of allTexts(unionFind)) {
      for (const { ask } of asks<UfState>(unionFind, text)) {
        if (ask.options.length !== 3) continue;
        const links = ask.options.slice(0, 2);
        expect(links, text).toEqual([...links].sort(byCodePoint));
      }
    }
  });

  it("every graph lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [[representations, "A-B"], [bfs, "A"], [bfs, "A-B"], [dfs, "A"], [topo, "A-B"], [dijkstra, "A-B 0"], [unionFind, "find A"], [unionFind, "union A B"], [mst, "A-B 1"]] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

describe("treekit predict helpers", () => {
  const tiny: TreeState = {
    nodes: [
      { id: 1, v: "", col: 2, depth: 0 }, { id: 2, v: "c", col: 0, depth: 1, state: "active" },
      { id: 3, v: "d", col: 4, depth: 1 }, { id: 4, v: "a", col: 0, depth: 2 }
    ],
    edges: [{ from: 1, to: 3 }, { from: 1, to: 2 }, { from: 2, to: 4 }],
    ptrs: [], frame: { c0: 0, c1: 4, depth: 2 },
    strip: { name: "w", tiles: [], ptrs: [{ at: 1, label: "c" }] }
  };
  it("reads the active node, children left to right, strip flags and trie paths", () => {
    expect(activeNode(tiny)!.id).toBe(2);
    expect(childrenOf(tiny, 1).map((n) => n.id)).toEqual([2, 3]);
    expect(stripAt(tiny, "c")).toBe(1);
    expect(stripAt(tiny, "i")).toBeUndefined();
    expect(trieFind(tiny, "ca")!.id).toBe(4);
    expect(trieFind(tiny, "")!.id).toBe(1);
    expect(trieFind(tiny, "cx")).toBeUndefined();
  });

  it("bst: Go left or right matches the key against the node it is compared with, and the walk goes that way", () => {
    for (const text of allTexts(bst)) {
      for (const { i, ask, steps } of asks<BstState>(bst, text)) {
        const next = steps[i + 1], x = activeNode(next.state)!;
        const v = Number(/\((-?\d+)\)/.exec(next.op!)![1]);
        expect(picked(ask), `${text} ${i}`).toBe(v < Number(x.v) ? "Left" : "Right");
        const after = steps[i + 2];
        if (next.kind === "check" && after.op === next.op) {
          const went = childrenOf(after.state, x.id).filter((k) => k.state !== undefined);
          expect(went.length, `${text} ${i}`).toBe(1);
          // Columns shift as the tree grows, so compare inside the later drawing.
          const xs = after.state.nodes.find((n) => n.id === x.id)!;
          expect(picked(ask), `${text} ${i}`).toBe(went[0].col < xs.col ? "Left" : "Right");
        }
      }
    }
    // The brief's example: inserting 30 under 50 goes left.
    const first = asks<BstState>(bst, "insert 50, insert 30")[0];
    expect(first.ask.q).toContain("compares 30 with 50");
    expect(picked(first.ask)).toBe("Left");
  });

  it("avl names the rotations the generator then performs", () => {
    const want: Record<string, string[]> = { "No rotation": [], LL: ["rotateRight"], RR: ["rotateLeft"], LR: ["rotateLeft", "rotateRight"], RL: ["rotateRight", "rotateLeft"] };
    const options = new Set<string>();
    const seen = new Set<string>();
    for (const text of allTexts(avl)) {
      for (const { i, ask, steps } of asks<AvlState>(avl, text)) {
        const a = picked(ask);
        options.add(ask.options.join("|"));
        // The double option covers LR and RL, so the why names the case.
        const key = a === "No rotation" ? a : (a.endsWith("(LL)") ? "LL" : a.endsWith("(RR)") ? "RR" : ask.why.match(/the (LR|RL) case/)![1]);
        seen.add(key);
        const rots: string[] = [];
        // i + 1 attaches the leaf, i + 2 checks the balance, and any rotations follow.
        for (let k = i + 3; k < steps.length && steps[k].op?.startsWith("rotate"); k++) rots.push(steps[k].op!.replace(/\(.*$/, ""));
        expect(rots, `${text} ${i}`).toEqual(want[key]);
        expect(steps[i + 2].state.cases.length > steps[i].state.cases.length, `${text} ${i}`).toBe(key !== "No rotation");
      }
    }
    expect([...seen].sort()).toEqual(["LL", "LR", "No rotation", "RL", "RR"]);
    // The option set never varies with the answer, so it cannot give the case away.
    expect(options.size).toBe(1);
  });

  it("traversals answer with the node the next step writes", () => {
    for (const text of allTexts(traversals)) {
      for (const { i, ask, steps } of asks<TravState>(traversals, text)) {
        const next = steps[i + 1];
        expect(Number(picked(ask)), `${text} ${i}`).toBe(next.state.out[next.state.out.length - 1]);
        expect(activeNode(next.state)!.v, `${text} ${i}`).toBe(Number(picked(ask)));
      }
    }
  });

  it("binary heap and heap sort answer Yes exactly when the next step swaps", () => {
    for (const text of allTexts(heap)) {
      for (const { i, ask, steps } of asks<HeapState>(heap, text)) expect(picked(ask) === "Yes", `${text} ${i}`).toBe(steps[i + 1].kind === "move");
    }
    for (const text of allTexts(heapSort)) {
      for (const { i, ask, steps } of asks<HsState>(heapSort, text)) {
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(steps[i + 1].kind === "move");
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(steps[i + 1].state.swaps === steps[i].state.swaps + 1);
      }
    }
  });

  it("trie answers child questions from the tree drawn before, and search from the end flag", () => {
    let finals = 0;
    for (const text of [...allTexts(trie), "insert abc, insert def, search abc", "insert abc, insert dexy, search ab"]) {
      for (const { i, ask, steps } of asks<TrieState>(trie, text)) {
        const next = steps[i + 1], a = picked(ask) === "Yes";
        const child = /reads "(\w)"\. Does (?:the root|the node for "(\w*)")/.exec(ask.q);
        if (child) expect(a, `${text} ${i}`).toBe(trieFind(steps[i].state, (child[2] ?? "") + child[1]) !== undefined);
        else { finals++; expect(a, `${text} ${i}`).toBe(next.kind === "found"); }
      }
    }
    expect(finals).toBe(2);
  });

  it("autocomplete counts new nodes, follows the walk, and collects in letter order", () => {
    for (const text of allTexts(autocomplete)) {
      for (const { i, ask, steps } of asks<AcState>(autocomplete, text)) {
        const cur = steps[i], next = steps[i + 1], a = picked(ask);
        if (ask.q.includes("new nodes")) expect(Number(a), `${text} ${i}`).toBe(next.state.size - cur.state.size);
        else if (a === "Yes" || a === "No") expect(a === "Yes", `${text} ${i}`).toBe(next.kind !== "empty");
        else {
          expect(a, `${text} ${i}`).toBe(next.state.out[next.state.out.length - 1]);
          const left = next.state.nodes.flatMap((n) => (n.tag?.startsWith(next.state.prefix) && !cur.state.out.includes(n.tag) ? [n.tag] : [])).sort();
          expect(a, `${text} ${i}`).toBe(left[0]);
        }
      }
    }
  });

  it("segment tree takes, skips or splits by the ranges, and sums the two halves", () => {
    for (const text of allTexts(segment)) {
      for (const { i, ask, steps } of asks<SegState>(segment, text)) {
        const next = steps[i + 1], a = picked(ask);
        const visit = /^visit (\d+)\.\.(\d+)$/.exec(next.op!);
        if (visit) {
          const l = Number(visit[1]), r = Number(visit[2]), ql = stripAt(next.state, "l")!, qr = stripAt(next.state, "r")!;
          const want = ql <= l && r <= qr ? "Take its sum whole" : qr < l || r < ql ? "Skip it: no overlap" : "Split into both halves";
          expect(a, `${text} ${i}`).toBe(want);
          expect(a === "Split into both halves", `${text} ${i}`).toBe(next.kind === "move");
        } else {
          const x = next.state.nodes.find((n) => n.state === "active")!;
          const sum = childrenOf(next.state, x.id).reduce((t, k) => t + Number(k.v), 0);
          expect(Number(a), `${text} ${i}`).toBe(x.v);
          expect(Number(a), `${text} ${i}`).toBe(sum);
        }
      }
    }
  });

  it("every tree lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [
      [traversals, "7"], [bst, "insert 1"], [bst, "search 1"], [bst, "delete 1"], [avl, "1"], [avl, "1 1"],
      [heap, "pop"], [heap, "push 1"], [heapSort, "1 2"], [trie, "insert a"], [trie, "search a"],
      [autocomplete, "a, prefix a"], [autocomplete, "a, prefix b"], [segment, "array 7, query 0 0"]
    ] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

describe("row and search lesson predict helpers", () => {
  it("binary search keeps the right half for 7 in 1 3 5 7 9, and always the side the target is on", () => {
    expect(picked(asks<BinaryState>(binarySearch, "1 3 5 7 9 target 7")[0].ask)).toBe("Right half");
    for (const text of allTexts(binarySearch)) {
      const all = asks<BinaryState>(binarySearch, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const { nums, mid, target, moved } = steps[i + 1].state;
        expect(picked(ask) === "Right half", `${text} ${i}`).toBe(moved === "lo");
        expect(picked(ask) === "Right half", `${text} ${i}`).toBe(nums[mid!] < target);
      }
    }
  });

  it("linear search stops exactly at the first cell equal to the target", () => {
    for (const text of allTexts(linearSearch)) {
      for (const { i, ask, steps } of asks<LinearState>(linearSearch, text)) {
        const next = steps[i + 1], { nums, i: k, target } = next.state;
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.kind === "found");
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(nums.indexOf(target) === k);
      }
    }
  });

  it("two pointers moves the pointer the sum calls for, and stops on the pair", () => {
    for (const text of allTexts(twoPointers)) {
      for (const { i, ask, steps } of asks<TwoPtrState>(twoPointers, text)) {
        const { nums, lo, hi, target, moved } = steps[i + 1].state, sum = nums[lo] + nums[hi];
        const want = sum === target ? "Stop: the pair is found" : sum < target ? "lo moves right" : "hi moves left";
        expect(picked(ask), `${text} ${i}`).toBe(want);
        if (sum !== target) expect(moved, `${text} ${i}`).toBe(sum < target ? "lo" : "hi");
      }
    }
  });

  it("sliding window answers Yes exactly when the new sum beats the old best", () => {
    for (const text of allTexts(slidingWindow)) {
      for (const { i, ask, steps } of asks<WindowState>(slidingWindow, text)) {
        const cur = steps[i].state, next = steps[i + 1].state;
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.improved);
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.sum > cur.best!);
        expect(next.sum).toBe(next.nums.slice(next.lo, next.hi + 1).reduce((a, b) => a + b, 0));
      }
    }
  });

  it("prefix sums answer with the running total and the range sum", () => {
    for (const text of allTexts(prefixSums)) {
      for (const { i, ask, steps } of asks<PrefixState>(prefixSums, text)) {
        const next = steps[i + 1], { nums } = next.state, a = Number(picked(ask));
        const total = (l: number, r: number) => nums.slice(l, r + 1).reduce((x, y) => x + y, 0);
        if (next.kind === "add") {
          const k = next.state.p.findIndex((v, j) => v !== null && steps[i].state.p[j] === null);
          expect(a, `${text} ${i}`).toBe(next.state.p[k]);
          expect(a, `${text} ${i}`).toBe(total(0, k - 1));
        } else {
          const [l, r] = next.state.q!;
          expect(String(a), `${text} ${i}`).toBe(next.ret);
          expect(a, `${text} ${i}`).toBe(total(l, r));
        }
      }
    }
  });

  it("two-sum answers Yes exactly when the partner was seen, and a No is followed by remembering the number", () => {
    for (const text of allTexts(twoSum)) {
      for (const { i, ask, steps } of asks<FmState>(twoSum, text)) {
        const next = steps[i + 1], k = next.state.i!, { nums, target } = next.state;
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.kind === "found");
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(nums.slice(0, k).includes(target - nums[k]));
        if (picked(ask) === "No") expect(steps[i + 2].kind, `${text} ${i}`).toBe("add");
      }
    }
  });

  it("fast and slow answer Yes exactly when fast lands on slow's node", () => {
    for (const text of allTexts(fastSlow)) {
      const all = asks<FsState>(fastSlow, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const next = steps[i + 1];
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.kind === "found");
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(next.state.fast === next.state.slow);
      }
    }
  });

  it("arrays name the value the shift copies: the last one for insert, the one after the gap for remove", () => {
    for (const text of allTexts(arrays)) {
      for (const { i, ask, steps } of asks<ArrayState>(arrays, text)) {
        const cur = steps[i].state, next = steps[i + 1].state, a = Number(picked(ask));
        expect(a, `${text} ${i}`).toBe(cur.data[next.from]);
        expect(a, `${text} ${i}`).toBe(next.data[next.at]);
        expect(Math.abs(next.at - next.from)).toBe(1);
      }
    }
    const first = asks<ArrayState>(arrays, "append 1, append 2, append 3, insert 0 9")[0];
    expect(picked(first.ask)).toBe("3");
  });

  it("strings append the word back to front and call a palindrome by comparing", () => {
    for (const text of allTexts(strings)) {
      for (const { i, ask, steps } of asks<StringState>(strings, text)) {
        const next = steps[i + 1].state, a = picked(ask), word = next.s.join("");
        if (a === "Yes" || a === "No") expect(a === "Yes", `${text} ${i}`).toBe([...word].reverse().join("") === word);
        else {
          expect(a, `${text} ${i}`).toBe(next.out[next.out.length - 1]);
          expect(a, `${text} ${i}`).toBe(next.s[next.s.length - next.out.length]);
        }
      }
    }
  });

  it("big-o names the next pair of the nested loop", () => {
    for (const text of allTexts(bigO)) {
      for (const { i, ask, steps } of asks<BigOState>(bigO, text)) {
        const cur = steps[i].state, next = steps[i + 1].state, n = cur.nums.length;
        expect(picked(ask), `${text} ${i}`).toBe(`a[${next.i}] and a[${next.j}]`);
        // Every option is a real pair inside the array, so no option is ruled out by its indices alone.
        expect(ask.options.length, `${text} ${i}`).toBeGreaterThanOrEqual(2);
        for (const o of ask.options) {
          const [, x, y] = /^a\[(\d+)\] and a\[(\d+)\]$/.exec(o)!.map(Number);
          expect(x < y && y < n, `${text} ${i}: ${o}`).toBe(true);
        }
        const want = cur.j + 1 < n ? [cur.i, cur.j + 1] : [cur.i + 1, cur.i + 2];
        expect([next.i, next.j], `${text} ${i}`).toEqual(want);
      }
    }
  });

  it("every row, list and recursion truth test above has asks to check", () => {
    for (const lesson of [linearSearch, twoPointers, slidingWindow, prefixSums, twoSum, arrays, strings, bigO,
      stack, queue, deque, callStack]) {
      expect(allTexts(lesson).reduce((k, t) => k + asks(lesson, t).length, 0), lesson.id).toBeGreaterThan(0);
    }
  });

  it("every row and search lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [
      [linearSearch, "1 target 1"], [linearSearch, "1 target 2"], [binarySearch, "1 target 1"], [binarySearch, "1 target 2"],
      [twoPointers, "1 2 target 3"], [slidingWindow, "1 2 k 1"], [prefixSums, "1 2 query 0 0"], [twoSum, "1 2 target 2"],
      [fastSlow, "1 2"], [arrays, "append 1"], [strings, "aaa"], [bigO, "1 2"]
    ] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

describe("list, stack, queue and hash lesson predict helpers", () => {
  it("the singly linked list names the one pointer the next step writes", () => {
    for (const text of allTexts(sll)) {
      const all = asks<SllState>(sll, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const cur = steps[i].state, next = steps[i + 1].state, a = picked(ask);
        const moved = next.nodes.filter((n) => cur.nodes.some((c) => c.id === n.id && c.next !== n.next)).map((n) => n.id);
        if (a === "head" || a === "tail") {
          expect(moved, `${text} ${i}`).toEqual([]);
          expect(cur[a] !== next[a], `${text} ${i}`).toBe(true);
        } else {
          expect(moved.length, `${text} ${i}`).toBe(1);
          const id = moved[0];
          if (a === "the new node's next") expect(cur.nodes.find((c) => c.id === id)?.lift, `${text} ${i}`).toBe(true);
          if (a === "the old tail's next") expect(id, `${text} ${i}`).toBe(cur.tail);
          if (a === "the previous node's next") expect(id, `${text} ${i}`).toBe(cur.prev);
        }
      }
    }
  });

  it("the doubly linked list names the one link or end the next step writes", () => {
    for (const text of allTexts(dll)) {
      const all = asks<DllState>(dll, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const cur = steps[i].state, next = steps[i + 1].state, a = picked(ask);
        if (a === "head" || a === "tail") {
          expect(next.active, `${text} ${i}`).toEqual([]);
          expect(cur[a] !== next[a], `${text} ${i}`).toBe(true);
          continue;
        }
        expect(next.active.length, `${text} ${i}`).toBe(1);
        const [id, field] = next.active[0].split(":"), n = Number(id);
        expect(a.endsWith(field), `${text} ${i}`).toBe(true);
        const was = cur.nodes.find((c) => c.id === n);
        if (a.startsWith("the new node's")) expect(was?.lift, `${text} ${i}`).toBe(true);
        if (a === "the old head's prev") expect(n, `${text} ${i}`).toBe(cur.head);
        if (a === "the old tail's next") expect(n, `${text} ${i}`).toBe(cur.tail);
        if (a === "the new head's prev") expect(n, `${text} ${i}`).toBe(next.head);
        if (a === "the new tail's next") expect(n, `${text} ${i}`).toBe(next.tail);
      }
    }
  });

  it("stack, queue and deque answer with the value at the end the op works on", () => {
    for (const text of allTexts(stack)) {
      for (const { i, ask, steps } of asks<StackState>(stack, text)) {
        const items = steps[i].state.items;
        expect(Number(picked(ask)), `${text} ${i}`).toBe(items[items.length - 1].v);
        expect(picked(ask), `${text} ${i}`).toBe(steps[i + 1].ret);
      }
    }
    for (const text of allTexts(queue)) {
      for (const { i, ask, steps } of asks<QueueState>(queue, text)) {
        expect(Number(picked(ask)), `${text} ${i}`).toBe(steps[i].state.items[0].v);
        expect(picked(ask), `${text} ${i}`).toBe(steps[i + 1].ret);
      }
    }
    for (const text of allTexts(deque)) {
      for (const { i, ask, steps } of asks<DequeState>(deque, text)) {
        const items = steps[i].state.items, op = steps[i + 1].op!.toLowerCase();
        expect(Number(picked(ask)), `${text} ${i}`).toBe(op.includes("front") ? items[0].v : items[items.length - 1].v);
        expect(picked(ask), `${text} ${i}`).toBe(steps[i + 1].ret);
      }
    }
  });

  it("hash tables answer with key % m, the bucket or slot the op then works in", () => {
    for (const text of allTexts(chaining)) {
      const all = asks<ChainState>(chaining, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const key = Number(/\((\d+)\)/.exec(steps[i + 1].op!)![1]);
        expect(Number(picked(ask)), `${text} ${i}`).toBe(key % 5);
        expect(Number(picked(ask)), `${text} ${i}`).toBe(steps[i + 1].state.bucket);
      }
    }
    for (const text of allTexts(openAddressing)) {
      const all = asks<OaState>(openAddressing, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const key = Number(/\((\d+)\)/.exec(steps[i + 1].op!)![1]);
        expect(Number(picked(ask)), `${text} ${i}`).toBe(key % steps[i].state.slots.length);
        expect(Number(picked(ask)), `${text} ${i}`).toBe(steps[i + 1].state.home);
      }
    }
  });

  it("every list, stack, queue and hash lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [
      [sll, "addlast 1"], [sll, "delete 1"], [dll, "addfirst 1"], [dll, "removelast"], [stack, "push 1"], [stack, "pop"],
      [queue, "offer 1"], [queue, "poll"], [deque, "pushfront 1"], [deque, "popback"], [chaining, "add 1"], [openAddressing, "add 1"]
    ] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});

describe("recursion lesson predict helpers", () => {
  const fact = (k: number): number => (k <= 1 ? 1 : k * fact(k - 1));

  it("the call stack answers with k! as each frame returns", () => {
    for (const text of allTexts(callStack)) {
      for (const { i, ask, steps } of asks<CallStackState>(callStack, text)) {
        const frames = steps[i + 1].state.frames, k = frames[frames.length - 1].k;
        expect(Number(picked(ask)), `${text} ${i}`).toBe(fact(k));
        expect(picked(ask), `${text} ${i}`).toBe(steps[i + 1].ret);
      }
    }
    expect(asks<CallStackState>(callStack, "4").map(({ ask }) => picked(ask))).toEqual(["1", "24"]);
  });

  it("backtracking names the move the path takes next", () => {
    for (const text of allTexts(backtracking)) {
      const all = asks<SubsetsState>(backtracking, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const cur = steps[i].state, next = steps[i + 1].state, a = picked(ask);
        if (a === "Take an item") expect(next.path, `${text} ${i}`).toEqual([...cur.path, cur.items[next.depth]]);
        else if (a === "Undo the last take") expect(next.path, `${text} ${i}`).toEqual(cur.path.slice(0, -1));
        else if (a === "Record the path") expect(next.found[next.found.length - 1], `${text} ${i}`).toEqual(cur.path);
        else {
          expect(a, `${text} ${i}`).toBe("Skip an item");
          expect(next.path, `${text} ${i}`).toEqual(cur.path);
          expect(next.found.length, `${text} ${i}`).toBe(cur.found.length);
        }
      }
    }
  });

  it("n-queens answers Yes exactly when no placed queen shares the column or a diagonal", () => {
    for (const text of allTexts(nQueens)) {
      const all = asks<QueensState>(nQueens, text);
      expect(all.length, text).toBeGreaterThan(0);
      for (const { i, ask, steps } of all) {
        const { row, col, attacker } = steps[i + 1].state, placed = steps[i].state.cols.slice(0, row);
        const safe = placed.every((c, r) => c !== col && Math.abs(c - col!) !== row - r);
        expect(picked(ask) === "Yes", `${text} ${i}`).toBe(safe);
        expect(attacker === null, `${text} ${i}`).toBe(safe);
      }
    }
  });

  it("every recursion lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [[callStack, "0"], [callStack, "1"], [backtracking, "5"], [nQueens, "2"], [nQueens, "3"]] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});
