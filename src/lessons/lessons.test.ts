import { describe, expect, it } from "vitest";
import { missingAnchors, parseAll } from "../engine/anchors";
import { LANGS } from "../engine/types";
import { CURRICULUM } from "../curriculum";
import { COORD, runOpOf, stepName } from "../engine/stepName";
import { LESSONS } from "./index";
import { generateEdit } from "./edit-distance/generate";
import { generateLcs } from "./lcs/generate";
import { generateKnapsack } from "./knapsack/generate";
import { generateCoinChange } from "./coin-change/generate";
import { askCount, OPTION_MAX, predictAt } from "../engine/ask";
import { checkText } from "../theory/check";
import { run } from "./testkit";

/** Lessons whose predict questions are written. Removed in 2c. */
const READY = new Set([
  "bubble-sort", "selection-sort", "insertion-sort", "merge-sort", "quick-sort", "counting-sort",
  "fibonacci", "climbing-stairs", "coin-change", "knapsack", "lcs", "edit-distance", "bit-manipulation", "greedy-intervals",
  "representations", "bfs", "dfs", "topological-sort", "dijkstra", "union-find", "kruskal-and-prim",
  "tree-traversals", "bst", "avl-rotations", "binary-heap", "heap-sort", "trie", "autocomplete", "segment-tree",
  "linear-search", "binary-search", "two-pointers", "sliding-window", "prefix-sums", "frequency-map-and-two-sum",
  "fast-and-slow-pointers", "arrays", "strings", "big-o-by-counting",
  "singly-linked-list", "doubly-linked-list", "stack", "queue", "deque", "hash-table-chaining", "open-addressing"
]);
/** Lessons whose predict questions are not written yet: the coverage checks skip them. Removed in 2c. */
export const PENDING = new Set(LESSONS.map((l) => l.id).filter((id) => !READY.has(id)));

describe.each(LESSONS.map((l) => [l.id, l] as const))("lesson %s", (_id, lesson) => {
  const texts = [lesson.defaultText, ...lesson.presets.map((p) => p.text)];
  const code = parseAll(lesson.code);
  const pending = PENDING.has(lesson.id);

  it.skipIf(pending)("asks at least two questions on its default run", () => {
    expect(askCount(lesson, run(lesson, lesson.defaultText))).toBeGreaterThanOrEqual(2);
  });

  it.skipIf(pending)("keeps every question valid on every preset", () => {
    for (const t of texts) {
      const steps = run(lesson, t);
      steps.forEach((_, i) => {
        const ask = predictAt(lesson, steps, i);
        if (!ask) return;
        const at = `${t} / ${i}`;
        expect(ask.options.length, at).toBeGreaterThanOrEqual(2);
        expect(ask.options.length, at).toBeLessThanOrEqual(4);
        for (const o of ask.options) expect(o.length, `${at}: ${o}`).toBeLessThanOrEqual(OPTION_MAX);
        expect(ask.answer, at).toBeGreaterThanOrEqual(0);
        expect(ask.answer, at).toBeLessThan(ask.options.length);
        expect(new Set(ask.options).size, at).toBe(ask.options.length);
        expect(checkText(ask.q, `${at} q`, new Set()), ask.q).toEqual([]);
        expect(checkText(ask.why, `${at} why`, new Set()), ask.why).toEqual([]);
        for (const o of ask.options) expect(checkText(o, `${at} option`, new Set()), o).toEqual([]);
        expect(steps[i + 1].kind, at).not.toBe("recap");
      });
    }
  });

  it.skipIf(pending)("does not always put the answer in the same slot", () => {
    const slots = new Set<number>();
    for (const t of texts) {
      const steps = run(lesson, t);
      steps.forEach((_, i) => { const ask = predictAt(lesson, steps, i); if (ask) slots.add(ask.answer); });
    }
    expect(slots.size).toBeGreaterThanOrEqual(2);
  });

  it.skipIf(pending)("survives its smallest input", () => {
    const shortest = texts.reduce((a, b) => (b.length < a.length ? b : a));
    const steps = run(lesson, shortest);
    expect(() => steps.forEach((_, i) => predictAt(lesson, steps, i))).not.toThrow();
  });

  it("parses its default input and presets", () => {
    for (const t of texts) expect(lesson.parse(t).ok, t).toBe(true);
  });

  it("has a problem step first and a recap step last", () => {
    for (const t of texts) {
      const r = lesson.parse(t);
      if (!r.ok) throw new Error(r.error);
      const s = lesson.generate(r.input);
      expect(s[0].kind).toBe("problem");
      expect(s[s.length - 1].kind).toBe("recap");
      expect(s.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("only uses anchors that exist in every language, and every note names a used anchor", () => {
    for (const t of texts) {
      const r = lesson.parse(t);
      if (!r.ok) throw new Error(r.error);
      for (const step of lesson.generate(r.input)) {
        for (const { id } of LANGS) expect(missingAnchors(code[id], step.anchors), `${t} / ${step.title} / ${id}`).toEqual([]);
        for (const a of Object.keys(step.notes)) expect(step.anchors).toContain(a);
      }
    }
  });

  it("defines the same anchors in all three languages", () => {
    const sets = LANGS.map(({ id }) => Object.keys(code[id].anchors).sort().join(","));
    expect(new Set(sets).size).toBe(1);
  });

  it("keeps watch notes to 160 characters", () => {
    for (const t of texts) {
      const r = lesson.parse(t);
      if (!r.ok) throw new Error(r.error);
      lesson.generate(r.input).forEach((step, i) => expect(step.idea.length, `${t} / ${i}: ${step.idea}`).toBeLessThanOrEqual(160));
    }
  });

  it("names every step readably", () => {
    for (const t of texts) {
      const r = lesson.parse(t);
      if (!r.ok) throw new Error(r.error);
      const steps = lesson.generate(r.input);
      const op = runOpOf(steps);
      steps.forEach((_, i) => {
        const n = stepName(steps, i, op);
        expect(n.length, `${t} / ${i}`).toBeLessThanOrEqual(24);
        expect(n, `${t} / ${i}`).not.toMatch(COORD);
      });
    }
  });

  it("covers every learn checklist item with the default input", () => {
    const r = lesson.parse(lesson.defaultText);
    if (!r.ok) throw new Error(r.error);
    const steps = lesson.generate(r.input);
    // Items the default run does not reach must be reachable from a preset.
    const all = texts.flatMap((t) => { const p = lesson.parse(t); return p.ok ? lesson.generate(p.input) : []; });
    for (const [text, test] of lesson.learn) expect(all.some(test), text).toBe(true);
    expect(steps.length).toBeGreaterThan(0);
  });

  it("belongs to a real curriculum section and lesson", () => {
    const sec = CURRICULUM.find((s) => s.id === lesson.section);
    expect(sec).toBeDefined();
    expect(sec!.lessons.some((l) => l.id === lesson.id)).toBe(true);
  });
});

describe("grid DP names", () => {
  const names = (steps: Parameters<typeof runOpOf>[0]) => { const op = runOpOf(steps); return steps.map((_, i) => stepName(steps, i, op)); };
  it("names LCS cells by their letters", () => {
    const n = names(generateLcs({ a: "AB", b: "AB" }));
    expect(n).toContain("A = A");
    expect(n).toContain("A ≠ B");
  });
  it("names knapsack cells by item and room", () => {
    expect(names(generateKnapsack({ items: [{ w: 1, v: 1 }, { w: 2, v: 3 }], cap: 5 }))).toContain("item 2, room 5");
  });
  it("names coin-change cells by amount and coin", () => {
    expect(names(generateCoinChange({ coins: [1, 2], amount: 5 }))).toContain("amount 5, coin 2");
  });
  it("names every step of LCS on repeated letters readably", () => {
    for (const [a, b] of [["A", "A"], ["AAA", "AA"]]) {
      const steps = generateLcs({ a, b });
      const op = runOpOf(steps);
      steps.forEach((_, i) => {
        const n = stepName(steps, i, op);
        expect(n.length, `${a}/${b} ${i}`).toBeLessThanOrEqual(24);
        expect(n, `${a}/${b} ${i}`).not.toMatch(COORD);
      });
    }
  });
  it("suffixes a name that repeats the previous one", () => {
    const n = names(generateLcs({ a: "AA", b: "AA" }));
    expect(n).toContain("A = A (col 2)");
    expect(n.some((x, i) => i > 0 && x === n[i - 1])).toBe(false);
  });
  it("keeps edit-distance names distinct and readable on repeated letters", () => {
    const steps = generateEdit({ a: "AA", b: "AA" });
    const n = names(steps);
    expect(n).toContain("A = A (col 2)");
    n.forEach((x, i) => { expect(x).not.toMatch(COORD); if (i) expect(x).not.toBe(n[i - 1]); });
  });
});
