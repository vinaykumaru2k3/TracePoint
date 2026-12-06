import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCheck } from "../check/build";
import { LESSON_BY_ID } from "../lessons";
import { mount, text, walk } from "../test/hookHarness";

/* The repo has no DOM renderer: hooks run on the harness. Every element ref starts as a fake with a focus spy, and
   effect cleanups are kept so a test can unmount. */
const { cleanups } = vi.hoisted(() => ({ cleanups: [] as (() => void)[] }));
vi.mock("react", async () => {
  const actual = await vi.importActual<object>("react");
  const { hooks } = await import("../test/hookHarness");
  return {
    ...actual, ...hooks,
    useRef: (v: unknown) => hooks.useRef(v ?? { focus: vi.fn() }),
    useEffect: (f: () => void | (() => void)) => hooks.useEffect(() => { const c = f(); if (typeof c === "function") cleanups.push(c); }),
  };
});

const mod = await import("./CheckView");
const { default: CheckView, CheckStart, CheckQuestion, CheckSummary } = mod;
const { Icon } = await import("../design/ui");
const { Rich } = await import("../theory/inline");

type El = { type: unknown; props: Record<string, unknown>; ref?: { current: { focus: ReturnType<typeof vi.fn> } } };
/** Calls the view's own parts (pure, hook-free) so their buttons are reachable; Rich, Icon and Link stay elements. */
const PARTS = new Set<unknown>([CheckStart, CheckQuestion, CheckSummary]);
function expand(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(expand);
  if (!node || typeof node !== "object" || !("props" in node)) return node;
  const el = node as El;
  if (PARTS.has(el.type)) return expand((el.type as (p: unknown) => unknown)(el.props));
  const children = el.props.children === undefined ? undefined : expand(el.props.children);
  return { ...el, props: { ...el.props, children } };
}

const lesson = LESSON_BY_ID["arrays"];
const qs = buildCheck(lesson);
const n = qs.length;
const all = (t: unknown) => walk(t) as El[];
const buttons = (t: unknown) => all(t).filter((e) => e.type === "button");
const button = (t: unknown, label: string) => buttons(t).find((b) => text(b).trim().startsWith(label))!;
const opts = (t: unknown) => buttons(t).filter((b) => String(b.props.className).split(" ").includes("opt"));
const click = (b: El) => (b.props.onClick as () => void)();
const icons = (t: unknown) => all(t).filter((e) => e.type === Icon).map((e) => e.props.name);
const riches = (t: unknown) => all(t).filter((e) => e.type === Rich).map((e) => e.props.text);
const live = (t: unknown) => text(all(t).find((e) => e.props["aria-live"] === "polite")!);
const byId = (t: unknown, id: string) => all(t).find((e) => e.props.id === id)!;

let listener: ((e: unknown) => void) | undefined;
const key = (k: string, target: unknown = null) => listener!({ key: k, target, preventDefault() {}, metaKey: false, ctrlKey: false, altKey: false, defaultPrevented: false });
beforeEach(() => {
  cleanups.length = 0; listener = undefined;
  vi.stubGlobal("document", { addEventListener: (_: string, f: (e: unknown) => void) => { listener = f; }, removeEventListener: () => {} });
});
afterEach(() => { vi.unstubAllGlobals(); });

function view(last?: { right: number; total: number }) {
  const onDone = vi.fn();
  const m = mount(() => expand(CheckView({ lesson, last, onDone, traceHref: "/arrays/1" })));
  return { m, onDone, out: () => m.out() };
}

describe("CheckView start", () => {
  it("shows the count and time and a Start button", () => {
    const { out } = view();
    expect(text(out())).toContain(`${n} questions · about 2 min`);
    expect(button(out(), "Start")).toBeTruthy();
    expect(text(out())).not.toContain("Last time");
  });
  it("shows the last score and Retake when there is one", () => {
    const { out } = view({ right: 3, total: 5 });
    expect(text(out())).toContain("Last time 3/5");
    expect(button(out(), "Retake")).toBeTruthy();
    expect(button(out(), "Start")).toBeUndefined();
  });
  it("binds no keys before the start", () => {
    const { out } = view();
    listener && key("1");
    expect(text(out())).toContain(`${n} questions`);
  });
});

describe("CheckView question", () => {
  it("shows the progress line, focuses the stem and offers buttons", () => {
    const { out } = view();
    click(button(out(), "Start"));
    expect(text(out())).toContain(`Question 1 of ${n}`);
    const stem = byId(out(), "check-stem");
    expect(stem.ref!.current.focus).toHaveBeenCalled();
    expect(riches(stem)).toContain(qs[0].q);
    expect(opts(out())).toHaveLength(qs[0].options.length);
    expect(opts(out()).every((b) => b.props.disabled === false)).toBe(true);
  });
});

describe("CheckView answering", () => {
  it("a right pick says Right with the check icon, disables the options and focuses the result", () => {
    const { out } = view();
    click(button(out(), "Start"));
    click(opts(out())[qs[0].answer]);
    const t = out();
    expect(text(t)).toContain("Right");
    expect(text(t)).not.toContain("Not quite");
    expect(icons(byId(t, "check-result"))).toContain("check");
    expect(opts(t).every((b) => b.props.disabled === true)).toBe(true);
    expect(byId(t, "check-result").ref!.current.focus).toHaveBeenCalled();
    expect(live(t)).toMatch(/^Right/);
  });
  it("a wrong pick says Not quite with the warn icon, marks the answer and gives the why", () => {
    const { out } = view();
    click(button(out(), "Start"));
    const wrong = (qs[0].answer + 1) % qs[0].options.length;
    click(opts(out())[wrong]);
    const t = out();
    const res = byId(t, "check-result");
    expect(text(res)).toContain("Not quite");
    expect(icons(res)).toContain("warn");
    expect(riches(res)).toContain(qs[0].options[qs[0].answer]);
    expect(riches(res)).toContain(qs[0].why);
    const answerOpt = opts(t)[qs[0].answer];
    expect(String(answerOpt.props.className)).toContain("answer");
    expect(all(answerOpt).some((e) => e.props["aria-label"] === "The answer")).toBe(true);
    expect(all(opts(t)[wrong]).some((e) => e.props["aria-label"] === "Your pick")).toBe(true);
    expect(live(t)).toMatch(/^Not quite\. The answer is /);
    expect(opts(t).every((b) => b.props.disabled === true)).toBe(true);
  });
  it("key 1 picks option 1 and Enter goes on", () => {
    const { out } = view();
    click(button(out(), "Start"));
    key("1");
    expect(byId(out(), "check-result")).toBeTruthy();
    expect(all(opts(out())[0]).some((e) => String(e.props["aria-label"] ?? "").startsWith("Your pick"))).toBe(true);
    key("Enter");
    expect(text(out())).toContain(`Question 2 of ${n}`);
    expect(byId(out(), "check-result")).toBeUndefined();
  });
  it("ignores keys typed in an input and numbers past the options", () => {
    const { out } = view();
    click(button(out(), "Start"));
    key("1", { matches: (s: string) => s.includes("input"), closest: () => null });
    expect(byId(out(), "check-result")).toBeUndefined();
    key(String(qs[0].options.length + 1));
    expect(byId(out(), "check-result")).toBeUndefined();
  });
  it("Enter on a focused control is left to that control", () => {
    const { out } = view();
    click(button(out(), "Start"));
    key("1");
    key("Enter", { matches: () => false, closest: () => ({}) });
    expect(text(out())).toContain(`Question 1 of ${n}`);
  });
});

/** Picks the answer for the first `right` questions and a wrong option for the rest. */
function finish(out: () => unknown, right: number, upTo = n) {
  for (let i = 0; i < upTo; i++) {
    const q = qs[i];
    click(opts(out())[i < right ? q.answer : (q.answer + 1) % q.options.length]);
    if (i < upTo - 1) click(button(out(), "Next question"));
  }
}

describe("CheckView finishing", () => {
  it("shows the score, each result and why, Retake and the trace; reports once", () => {
    const { out, onDone } = view();
    click(button(out(), "Start"));
    finish(out, 3);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ right: 3, total: n });
    click(button(out(), "See results"));
    const t = out();
    expect(text(t)).toContain(`3/${n}`);
    const items = all(t).filter((e) => e.type === "li" && String(e.props.className).includes("check-item"));
    expect(items).toHaveLength(n);
    expect(items.filter((e) => text(e).includes("Right"))).toHaveLength(3);
    expect(items.filter((e) => text(e).includes("Not quite"))).toHaveLength(n - 3);
    for (const q of qs) expect(riches(t)).toContain(q.why);
    expect(button(t, "Retake")).toBeTruthy();
    expect(all(t).some((e) => e.props.to === "/arrays/1")).toBe(true);
    expect(byId(t, "check-score").ref!.current.focus).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it("Retake starts again at question 1 and reports the new run", () => {
    const { out, onDone } = view();
    click(button(out(), "Start"));
    finish(out, 3);
    click(button(out(), "See results"));
    click(button(out(), "Retake"));
    expect(text(out())).toContain(`Question 1 of ${n}`);
    finish(out, n);
    expect(onDone).toHaveBeenCalledTimes(2);
    expect(onDone).toHaveBeenLastCalledWith({ right: n, total: n });
  });
});

describe("CheckView partial run", () => {
  it("unmounting midway does not report", () => {
    const { out, onDone } = view();
    click(button(out(), "Start"));
    finish(out, 2, n - 1);
    cleanups.forEach((c) => c());
    expect(onDone).not.toHaveBeenCalled();
  });
});
