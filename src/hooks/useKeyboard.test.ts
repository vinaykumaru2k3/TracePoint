import { describe, expect, it, vi } from "vitest";
import { makeKeyHandler, type Keys } from "./useKeyboard";

const keys = () => ({ prev: vi.fn(), next: vi.fn(), first: vi.fn(), last: vi.fn(), toggle: vi.fn(), reset: vi.fn(), onStep: vi.fn() }) satisfies Keys;
const press = (k: Keys, key: string) =>
  makeKeyHandler(k, true)({ key, metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, target: null, preventDefault() {} } as unknown as KeyboardEvent);

describe("onStep", () => {
  it("is called when the learner steps with a key", () => {
    for (const key of ["ArrowRight", "ArrowLeft"]) {
      const k = keys();
      press(k, key);
      expect(k.onStep).toHaveBeenCalledTimes(1);
    }
  });
  it("is not called for keys that do not step", () => {
    const k = keys();
    for (const key of ["r", "f", " ", "a"]) press(k, key);
    expect(k.onStep).not.toHaveBeenCalled();
  });
});

const pressOn = (k: Keys, key: string, target: unknown) =>
  makeKeyHandler(k, true)({ key, metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false, target, preventDefault() {} } as unknown as KeyboardEvent);

describe("predict keys", () => {
  it("P calls predict", () => {
    for (const key of ["p", "P"]) {
      const k = { ...keys(), predict: vi.fn() };
      press(k, key);
      expect(k.predict).toHaveBeenCalledTimes(1);
    }
  });
  it("1 to 4 pick an option while pick is set", () => {
    const k = { ...keys(), pick: vi.fn() };
    press(k, "3");
    expect(k.pick).toHaveBeenCalledWith(2);
    press(k, "1");
    press(k, "4");
    expect(k.pick.mock.calls).toEqual([[2], [0], [3]]);
    press(k, "5");
    press(k, "0");
    expect(k.pick).toHaveBeenCalledTimes(3);
  });
  it("ignores 1 to 4 when no question is open", () => {
    const k = keys();
    expect(() => press(k, "3")).not.toThrow();
    for (const fn of Object.values(k)) expect(fn).not.toHaveBeenCalled();
  });
  it("Enter calls enter, but not on a button, link or input", () => {
    const k = { ...keys(), enter: vi.fn() };
    press(k, "Enter");
    expect(k.enter).toHaveBeenCalledTimes(1);
    vi.stubGlobal("HTMLElement", class {});
    try {
      for (const tag of ["button", "a", "input"]) {
        const el = Object.assign(new (globalThis.HTMLElement as unknown as new () => object)(), {
          matches: (s: string) => s.split(",").map((x) => x.trim()).some((x) => x === tag || x.startsWith(`${tag}[`)),
          closest: () => null, isContentEditable: false,
        });
        pressOn(k, "Enter", el);
      }
    } finally { vi.unstubAllGlobals(); }
    expect(k.enter).toHaveBeenCalledTimes(1);
  });
});
