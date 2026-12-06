import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "../test/hookHarness";

vi.mock("react", async () => ({ ...(await vi.importActual<object>("react")), ...(await import("../test/hookHarness")).hooks }));

const { timerArmed, usePlayer } = await import("./usePlayer");

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("timerArmed", () => {
  it("runs while playing, active and before the end", () => {
    expect(timerArmed(true, true, 1, 5)).toBe(true);
    expect(timerArmed(true, true, 5, 5)).toBe(false);
    expect(timerArmed(true, false, 1, 5)).toBe(false);
  });
  it("is off while held at a question", () => {
    expect(timerArmed(true, true, 1, 5, true)).toBe(false);
  });
});

describe("usePlayer hold", () => {
  it("pauses rather than skipping when Play is pressed at a held step", () => {
    const set = vi.fn();
    const h = mount(() => usePlayer(5, 1, set, true, true));
    h.out().toggle();
    expect(h.out().playing).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(set).not.toHaveBeenCalled();
  });

  it("stops a playing player once the step it lands on is held", () => {
    const set = vi.fn();
    let hold = false;
    const h = mount(() => usePlayer(5, 1, set, true, hold));
    h.out().toggle();
    expect(h.out().playing).toBe(true);
    hold = true;
    h.update(() => usePlayer(5, 1, set, true, hold));
    expect(h.out().playing).toBe(false);
  });

  it("plays on as before when nothing holds it", () => {
    const set = vi.fn();
    const h = mount(() => usePlayer(5, 1, set, true));
    h.out().toggle();
    expect(set).toHaveBeenCalledWith(2);
    expect(h.out().playing).toBe(true);
  });
});
