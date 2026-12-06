import { describe, expect, it } from "vitest";
import { LESSONS, LESSON_BY_ID } from "../lessons";
import { run } from "../lessons/testkit";
import { checkText } from "../theory/check";
import { linkIds } from "../theory/index";
import { plain } from "../app/CheckView";
import { leadSplit, struckSpans } from "../theory/inline";
import { buildCheck, costHead, costHeads, LADDER, type CheckQ } from "./build";

const links = linkIds();
const norm = (s: string) => s.trim();
const kinds = (qs: CheckQ[]) => qs.map((q) => q.kind).join(" ");

describe.each(LESSONS.map((l) => [l.id, l] as const))("check %s", (_id, L) => {
  const qs = buildCheck(L);

  it("has 3 to 5 well-formed questions", () => {
    expect(qs.length).toBeGreaterThanOrEqual(3);
    expect(qs.length).toBeLessThanOrEqual(5);
    for (const q of qs) {
      expect(q.options.length, q.q).toBeGreaterThanOrEqual(2);
      expect(q.options.length, q.q).toBeLessThanOrEqual(4);
      for (const o of q.options) expect(o.length, o).toBeLessThanOrEqual(60);
      expect(new Set(q.options).size, q.q).toBe(q.options.length);
      expect(q.answer, q.q).toBeGreaterThanOrEqual(0);
      expect(q.answer, q.q).toBeLessThan(q.options.length);
    }
  });

  it("passes the text checker", () => {
    qs.forEach((q, i) => {
      expect(checkText(q.q, `${i} q`, links), q.q).toEqual([]);
      expect(checkText(q.why, `${i} why`, links), q.why).toEqual([]);
      for (const o of q.options) expect(checkText(o, `${i} option`, links), o).toEqual([]);
    });
  });

  it("orders kinds cost, bug, fit, cost, recall", () => {
    expect(kinds(qs)).toMatch(L.theory.fit === false ? /^cost( bug)?( cost)? recall$/ : /^cost( bug)? fit( cost)? recall$/);
  });

  it("is deterministic", () => {
    expect(buildCheck(L)).toEqual(qs);
  });

  type Row = [op: string, cost: string, note: string, wrong: string[]];
  const rows: Row[] = L.theory.ops?.length
    ? L.theory.ops.map((r) => [r[0], r[1], r[2], r[3] ?? []])
    : L.costs.map((c) => [c[0], c[1], "", []]);
  const rowOf = (q: CheckQ) => rows.find(([op]) => q.q === `${L.title}, ${op}: what does it cost?`);

  it("asks costs from the ladder or the row's authored wrong costs, with the row's cost as the answer", () => {
    for (const q of qs.filter((x) => x.kind === "cost")) {
      const row = rowOf(q);
      expect(row, q.q).toBeTruthy();
      const [, cost, , wrong] = row!;
      expect(norm(q.options[q.answer])).toBe(norm(cost));
      for (const o of q.options) expect(LADDER.includes(o) || wrong.map(norm).includes(norm(o)) || norm(o) === norm(cost), o).toBe(true);
    }
  });

  it("never offers a wrong cost that the row's own cost or note names", () => {
    for (const q of qs.filter((x) => x.kind === "cost")) {
      const [, cost, note] = rowOf(q)!;
      const named = costHeads(`${cost} ${note}`);
      q.options.forEach((o, i) => { if (i !== q.answer) expect(named, `${q.q}: ${o}`).not.toContain(costHead(o)); });
    }
  });

  it("asks two cost questions only about different costs", () => {
    const heads = qs.filter((x) => x.kind === "cost").map((q) => costHead(q.options[q.answer]));
    expect(new Set(heads).size).toBe(heads.length);
  });

  it("offers only costs as cost options, and no two that share a leading term", () => {
    for (const q of qs.filter((x) => x.kind === "cost")) {
      for (const o of q.options) expect(o.replace(/`/g, ""), o).toMatch(/^O\(/);
      const heads = q.options.map(costHead);
      expect(new Set(heads).size, q.options.join(" ; ")).toBe(heads.length);
    }
  });

  it("answers fit with A good fit exactly when the stem came from useWhen", () => {
    const q = qs.find((x) => x.kind === "fit");
    if (L.theory.fit === false) { expect(q).toBeUndefined(); return; }
    if (!q) throw new Error("no fit question");
    expect(q.options).toEqual(["A good fit", "A poor fit"]);
    const fromUse = L.theory.useWhen.includes(q.why);
    expect(fromUse || L.theory.avoidWhen.includes(q.why)).toBe(true);
    expect(q.options[q.answer]).toBe(fromUse ? "A good fit" : "A poor fit");
  });

  it("answers recall with the option that fires first in the default run", () => {
    const q = qs.find((x) => x.kind === "recall")!;
    const steps = run(L, L.defaultText);
    const first = (label: string) => {
      const fn = L.learn.find(([l]) => l === label)![1];
      return steps.findIndex((s) => fn(s));
    };
    const truth = first(q.options[q.answer]);
    expect(truth).toBeGreaterThanOrEqual(0);
    q.options.forEach((o, i) => { if (i !== q.answer) expect(truth, o).toBeLessThan(first(o)); });
  });
});

describe("check across lessons", () => {
  it("does not always put the answer in slot 0", () => {
    const all = LESSONS.flatMap((l) => buildCheck(l));
    expect(all.some((q) => q.answer !== 0)).toBe(true);
  });
  it("asks a cost question for sliding-window and two-pointers", () => {
    for (const id of ["sliding-window", "two-pointers"]) {
      expect(buildCheck(LESSON_BY_ID[id]).some((q) => q.kind === "cost"), id).toBe(true);
    }
  });
  it("never offers both Kruskal's and Prim's cost in one kruskal-and-prim question", () => {
    for (const q of buildCheck(LESSON_BY_ID["kruskal-and-prim"])) {
      expect(q.options.includes("O(e log e)") && q.options.includes("O(e log n)"), q.q).toBe(false);
    }
  });
  it("asks cost stems that name one measured thing, with one defensible answer", () => {
    const costs = (id: string) => buildCheck(LESSON_BY_ID[id]).filter((q) => q.kind === "cost").map((q) => [q.q, q.options[q.answer]]);
    expect(costs("dijkstra")).toEqual([
      ["Dijkstra, time, binary heap: what does it cost?", "O(e log n)"],
      ["Dijkstra, space for distances: what does it cost?", "O(n)"],
    ]);
    expect(costs("kruskal-and-prim")).toEqual([
      ["Kruskal and Prim, Kruskal: what does it cost?", "O(e log e)"],
      ["Kruskal and Prim, Prim, binary heap: what does it cost?", "O(e log n)"],
    ]);
    expect(costs("bst")).toEqual([
      ["Binary search tree, search, insert, delete when balanced: what does it cost?", "O(log n)"],
      ["Binary search tree, search, insert, delete at worst: what does it cost?", "O(n)"],
    ]);
    /* The array-Dijkstra time and the balanced-tree space are not offered where they could be argued right. */
    const opts = (id: string, stem: string) => buildCheck(LESSON_BY_ID[id]).find((q) => q.q.includes(stem))!.options;
    expect(opts("dijkstra", "time, binary heap")).not.toContain("O(n²)");
    expect(opts("kruskal-and-prim", "Kruskal:")).not.toContain("O(e log n)");
  });
  it("asks no fit question when the theory opts out, as representations does", () => {
    expect(LESSON_BY_ID.representations.theory.fit).toBe(false);
    expect(buildCheck(LESSON_BY_ID.representations).some((q) => q.kind === "fit")).toBe(false);
    const base = LESSON_BY_ID.stack;
    expect(buildCheck(base).some((q) => q.kind === "fit")).toBe(true);
    expect(buildCheck({ ...base, theory: { ...base.theory, fit: false } }).some((q) => q.kind === "fit")).toBe(false);
  });
  it("names the right knapsack cell before the struck wrong one when read as plain text", () => {
    const q = buildCheck(LESSON_BY_ID.knapsack).find((x) => x.kind === "bug")!;
    const why = plain(q.why);
    expect(why.indexOf("dp[i-1][w - weight]")).toBeGreaterThanOrEqual(0);
    expect(why.indexOf("dp[i-1][w - weight]")).toBeLessThan(why.indexOf("dp[i][w - weight]"));
    expect(why).toContain("not dp[i][w - weight]");
  });
  it("frames every struck span as the mistake, so the why still reads right with the strike stripped", () => {
    /* A struck span sits in the pitfall's headline (which names the mistake) or right after "not" / "instead of". */
    const off: string[] = [];
    for (const l of LESSONS) for (const p of l.theory.pitfalls) {
      const rest = leadSplit(p)[1];
      for (const w of struckSpans(rest)) {
        if (!rest.includes(`not ~~${w}~~`) && !rest.includes(`instead of ~~${w}~~`)) off.push(`${l.id}: ${p}`);
      }
    }
    expect(off).toEqual([]);
  });
  it("lists every cost a text names", () => {
    expect(costHeads("O(1) average, `O(n)` worst. Rebuild is O(n · 2^n).")).toEqual(["O(1)", "O(n)", "O(n·2ⁿ)"]);
  });
  it("reads the leading term of a cost, whatever its spelling", () => {
    expect(costHead("`O(n!)` worst case")).toBe(costHead("O(n!) worst case"));
    expect(costHead("O(n · 2^n)")).toBe(costHead("O(n·2ⁿ)"));
    expect(costHead("O(α(n)) amortized")).toBe("O(α(n))");
    expect(costHead("O(1) average, O(n) worst")).toBe("O(1)");
    expect(costHead("none")).toBe("");
  });
  it("asks a bug question after the first cost when the theory has one", () => {
    const base = LESSON_BY_ID.stack;
    const pitfall = "Read `a[top - 1]`, not ~~`a[top]`~~ or ~~`a[0]`~~.";
    const L = { ...base, theory: { ...base.theory, pitfalls: [...base.theory.pitfalls, pitfall], bug: { ask: "Which line reads the top?", right: "`a[top - 1]`", wrong: "`a[top]`" } } };
    const qs = buildCheck(L);
    expect(kinds(qs)).toMatch(/^cost bug fit/);
    const b = qs[1];
    expect(b.q).toBe("Which line reads the top?");
    expect([...b.options].sort()).toEqual(["`a[0]`", "`a[top - 1]`", "`a[top]`"]);
    expect(b.options[b.answer]).toBe("`a[top - 1]`");
    expect(b.why).toBe(pitfall);
  });
  it("sets theory.bug exactly when a pitfall has a struck span", () => {
    const off = LESSONS.filter((l) => Boolean(l.theory.bug) !== l.theory.pitfalls.some((p) => struckSpans(p).length > 0)).map((l) => l.id);
    expect(off).toEqual([]);
  });
  it("finds struck spans", () => {
    expect(struckSpans("a ~~`x`~~ b ~~y~~")).toEqual(["`x`", "y"]);
  });
});
