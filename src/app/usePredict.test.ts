import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Ask, Step } from "../engine/types";
import { mount } from "../test/hookHarness";

vi.mock("react", async () => ({ ...(await vi.importActual<object>("react")), ...(await import("../test/hookHarness")).hooks }));

const { usePredict } = await import("./usePredict");
const { resetTips } = await import("../hooks/useStoredFlag");

const ASK: Ask = { q: "Next?", options: ["a", "b", "c"], answer: 1, why: "because" };
const lesson = { predict: () => ASK };
const steps = Array.from({ length: 6 }, (_, i) => ({ title: `s${i}` }) as unknown as Step<number>);

let data: Record<string, string>;
beforeEach(() => {
  data = {};
  vi.stubGlobal("localStorage", { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const setup = (key = "run") => mount(() => usePredict(lesson, steps, key));

describe("usePredict", () => {
  it("is off by default, so askAt is null even when the lesson asks", () => {
    const h = setup();
    expect(h.out().on).toBe(false);
    expect(h.out().askAt(1)).toBeNull();
  });

  it("returns the Ask from open once on", () => {
    const h = setup();
    h.out().setOn(true);
    expect(h.out().open(1)).toEqual(ASK);
  });

  it("records the first answer only", () => {
    const h = setup();
    h.out().setOn(true);
    h.out().answer(1, 2);
    h.out().answer(1, 0);
    expect(h.out().picked(1)).toEqual({ pick: 2 });
  });

  it("closes the question after an answer, and Show me is a null pick", () => {
    const h = setup();
    h.out().setOn(true);
    h.out().answer(1, null);
    expect(h.out().open(1)).toBeNull();
    expect(h.out().picked(1)).toEqual({ pick: null });
  });

  it("hides later steps only while the question is open", () => {
    const h = setup();
    h.out().setOn(true);
    expect(h.out().hidden(2, 1)).toBe(true);
    expect(h.out().hidden(1, 1)).toBe(false);
    h.out().answer(1, 1);
    expect(h.out().hidden(2, 1)).toBe(false);
  });

  it("hides nothing when predict is off", () => {
    expect(setup().out().hidden(2, 1)).toBe(false);
  });

  it("clears answers when the run key changes", () => {
    const h = setup("a");
    h.out().setOn(true);
    h.out().answer(1, 2);
    h.update(() => usePredict(lesson, steps, "b"));
    expect(h.out().picked(1)).toBeUndefined();
    expect(h.out().open(1)).toEqual(ASK);
  });

  it("does not revive answers when the key goes a, b, a", () => {
    const h = setup("a");
    h.out().setOn(true);
    h.out().answer(1, 2);
    h.update(() => usePredict(lesson, steps, "b"));
    h.update(() => usePredict(lesson, steps, "a"));
    expect(h.out().picked(1)).toBeUndefined();
    expect(h.out().open(1)).toEqual(ASK);
  });

  it("asks the lesson once per step and caches it", () => {
    const predict = vi.fn(() => ASK);
    const h = mount(() => usePredict({ predict }, steps, "run"));
    h.out().setOn(true);
    h.out().askAt(1); h.out().askAt(1); h.out().open(1);
    expect(predict).toHaveBeenCalledTimes(1);
  });

  it("toggle writes tracepoint-predict", () => {
    const h = setup();
    h.out().toggle();
    expect(data["tracepoint-predict"]).toBe("1");
    h.out().toggle();
    expect(data["tracepoint-predict"]).toBe("0");
  });

  it("markOffered writes the offered flag, and resetTips clears it but keeps the switch", () => {
    const h = setup();
    h.out().setOn(true);
    h.out().markOffered();
    expect(data["tracepoint-predict-offered"]).toBe("1");
    resetTips();
    expect(data["tracepoint-predict-offered"]).toBe("0");
    expect(data["tracepoint-predict"]).toBe("1");
  });

  it("an offer once shown counts as made: it stays this visit and is gone on the next, unanswered", () => {
    const h = setup();
    expect(h.out().offered).toBe(false);
    h.out().offerShown();
    expect(data["tracepoint-predict-offered"]).toBe("1");
    expect(h.out().offered).toBe(false);
    h.out().offerShown();
    expect(h.out().offered).toBe(false);
    // A new visit (a fresh mount) reads the flag: no offer.
    expect(setup().out().offered).toBe(true);
  });

  it("answering a shown offer closes it in the same visit", () => {
    const h = setup();
    h.out().offerShown();
    h.out().markOffered();
    expect(h.out().offered).toBe(true);
    expect(data["tracepoint-predict-offered"]).toBe("1");
  });
});
