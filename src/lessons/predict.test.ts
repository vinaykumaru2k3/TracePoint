import { describe, expect, it } from "vitest";
import { predictAt } from "../engine/ask";
import type { Ask, Step } from "../engine/types";
import { leftRight, pickValue, spaced, yesNo } from "./askkit";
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

  it("every graph lesson survives its smallest inputs", () => {
    for (const [lesson, text] of [[representations, "A-B"], [bfs, "A"], [bfs, "A-B"], [dfs, "A"], [topo, "A-B"], [dijkstra, "A-B 0"], [unionFind, "find A"], [unionFind, "union A B"], [mst, "A-B 1"]] as const) {
      expect(() => asks(lesson, text), `${lesson.id} ${text}`).not.toThrow();
    }
  });
});
