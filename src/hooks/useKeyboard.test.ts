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
  /* A stand-in element: it matches (and is its own closest) for selectors naming `sel` exactly. */
  const element = (sel: string) => {
    const hit = (s: string) => s.split(",").map((x) => x.trim()).includes(sel);
    const el = Object.assign(new (globalThis.HTMLElement as unknown as new () => object)(), { isContentEditable: false,
      matches: (s: string) => hit(s), closest: (s: string) => (hit(s) ? el : null) });
    return el;
  };
  it("Enter calls enter, but not on a button, link, input or other control", () => {
    const k = { ...keys(), enter: vi.fn() };
    press(k, "Enter");
    expect(k.enter).toHaveBeenCalledTimes(1);
    vi.stubGlobal("HTMLElement", class {});
    try {
      for (const sel of ["button", "a", "input", "select", "textarea", "[contenteditable]", "[role='button']", "[role='link']",
        "[role='slider']", "[role='tab']", "[role='option']", "[role='checkbox']", "[role='switch']"]) pressOn(k, "Enter", element(sel));
      pressOn(k, "Enter", element("div"));
    } finally { vi.unstubAllGlobals(); }
    expect(k.enter).toHaveBeenCalledTimes(2);
  });
  it("Enter on a summary does nothing while a question is open", () => {
    const k = { ...keys(), pick: vi.fn(), enter: vi.fn() };
    vi.stubGlobal("HTMLElement", class {});
    try { pressOn(k, "Enter", element("summary")); } finally { vi.unstubAllGlobals(); }
    for (const fn of Object.values(k)) expect(fn).not.toHaveBeenCalled();
  });
});
