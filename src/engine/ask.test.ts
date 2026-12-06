import { describe, expect, it } from "vitest";
import { askCount, makeAsk, predictAt } from "./ask";
import type { Ask, Step } from "./types";

const ASK: Ask = { q: "q?", options: ["a", "b"], answer: 0, why: "w" };
const steps = (n: number) => Array.from({ length: n }, () => ({}) as Step<number>);
const withPredict = { predict: () => ASK };

describe("makeAsk", () => {
  it("sorts all-numeric options ascending and finds the answer", () => {
    expect(makeAsk("q?", [5, 2, 9], 2, "w")).toEqual({ q: "q?", options: ["2", "5", "9"], answer: 0, why: "w" });
  });
  it("keeps the given order for text options", () => {
    expect(makeAsk("q?", ["Yes", "No"], "No", "w")!.answer).toBe(1);
  });
  it("drops duplicates, keeping the first", () => {
    expect(makeAsk("q?", [3, 3, 4], 4, "w")!.options).toEqual(["3", "4"]);
  });
  it("returns null for invalid asks", () => {
    expect(makeAsk("q?", [1, 2], 3, "w")).toBeNull();
    expect(makeAsk("q?", [2, 2], 2, "w")).toBeNull();
    expect(makeAsk("q?", [1, 2, 3, 4, 5], 1, "w")).toBeNull();
    expect(makeAsk("q?", ["x".repeat(61), "b"], "b", "w")).toBeNull();
    expect(makeAsk("", [1, 2], 1, "w")).toBeNull();
  });
});

describe("predictAt and askCount", () => {
  it("asks only for the middle moves", () => {
    const s = steps(5);
    expect([0, 1, 2, 3, 4].map(i => predictAt(withPredict, s, i) !== null)).toEqual([false, true, true, false, false]);
    expect(askCount(withPredict, s)).toBe(2);
  });
  it("is null without predict", () => {
    const s = steps(5);
    expect([0, 1, 2, 3, 4].every(i => predictAt({}, s, i) === null)).toBe(true);
    expect(askCount({}, s)).toBe(0);
  });
});
