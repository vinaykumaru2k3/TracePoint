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
