import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "../test/hookHarness";

vi.mock("react", async () => ({ ...(await vi.importActual<object>("react")), ...(await import("../test/hookHarness")).hooks }));

const { CHECKS_KEY, loadChecks, useChecks } = await import("./useChecks");

let data: Record<string, string>;
let failSet = false;
beforeEach(() => {
  data = {}; failSet = false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => { if (failSet) throw new Error("full"); data[k] = v; },
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("loadChecks", () => {
  it("uses the tracepoint-checks key", () => { expect(CHECKS_KEY).toBe("tracepoint-checks"); });
  it.each([
    ["a missing key", null],
    ["not json", "not json"],
    ["an array", "[]"],
    ["a string right", '{"a":{"right":"3","total":5}}'],
    ["right above total", '{"a":{"right":6,"total":5}}'],
    ["a negative right", '{"a":{"right":-1,"total":5}}'],
  ])("returns {} for %s", (_n, raw) => {
    if (raw !== null) data[CHECKS_KEY] = raw;
    expect(loadChecks()).toEqual({});
  });
  it("drops bad entries and keeps good ones", () => {
    data[CHECKS_KEY] = JSON.stringify({
      good: { right: 3, total: 5 }, zero: { right: 0, total: 1 }, big: { right: 1, total: 6 },
      none: { right: 0, total: 0 }, frac: { right: 1.5, total: 5 }, nul: null,
    });
    expect(loadChecks()).toEqual({ good: { right: 3, total: 5 }, zero: { right: 0, total: 1 } });
  });
});

describe("useChecks", () => {
  it("saves a score as JSON under the key", () => {
    const h = mount(() => useChecks());
    h.out()[1]("arrays", { right: 4, total: 5 });
    expect(JSON.parse(data[CHECKS_KEY])).toEqual({ arrays: { right: 4, total: 5 } });
    expect(h.out()[0]).toEqual({ arrays: { right: 4, total: 5 } });
  });
  it("does not throw when storage fails", () => {
    failSet = true;
    const h = mount(() => useChecks());
    expect(() => h.out()[1]("arrays", { right: 1, total: 5 })).not.toThrow();
    expect(h.out()[0].arrays).toEqual({ right: 1, total: 5 });
  });
});
