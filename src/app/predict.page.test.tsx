import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { LESSON_BY_ID } from "../lessons";
import { runOpOf, stepName } from "../engine/stepName";
import { kindColor } from "../design/ui";
import type { PredictPick } from "./usePredict";
// @ts-expect-error node:fs has no types in the app tsconfig
import { readFileSync } from "node:fs";

/* The repo renders to static markup (no DOM), so a click cannot happen here. The answers a click would record
   live in this map instead; Predict.test.tsx checks that a click records the answer and moves to the next step. */
const answers = new Map<number, PredictPick>();
vi.mock("./usePredict", async (importOriginal) => {
  const real = await importOriginal<typeof import("./usePredict")>();
  return {
    ...real,
    usePredict: (...args: Parameters<typeof real.usePredict>) => {
      const api = real.usePredict(...args);
      const open = (i: number) => (answers.has(i) ? null : api.askAt(i));
      return {
        ...api, open,
        picked: (i: number) => answers.get(i),
        answer: (i: number, pick: number | null) => { if (!answers.has(i)) answers.set(i, { pick }); },
        hidden: (j: number, idx: number) => open(idx) !== null && j > idx,
      };
    },
  };
});

/* The keys the page hands the keyboard handler, the hold it hands the player and the steps it jumps to, caught from
   the last render so a key press can be replayed without a DOM. */
const caught: { keys?: import("../hooks/useKeyboard").Keys; hold?: boolean; jumps: number[] } = { jumps: [] };
vi.mock("../hooks/useKeyboard", async (importOriginal) => {
  const real = await importOriginal<typeof import("../hooks/useKeyboard")>();
  return { ...real, useKeyboard: (keys: import("../hooks/useKeyboard").Keys, enabled?: boolean) => { caught.keys = keys; real.useKeyboard(keys, enabled); } };
});
vi.mock("../engine/usePlayer", async (importOriginal) => {
  const real = await importOriginal<typeof import("../engine/usePlayer")>();
  return {
    ...real,
    usePlayer: (...args: Parameters<typeof real.usePlayer>) => {
      caught.hold = args[4];
      return { ...real.usePlayer(...args), jump: (i: number) => { caught.jumps.push(i); } };
    },
  };
});

const { AppRoutes } = await import("./App");
const { timerArmed } = await import("../engine/usePlayer");

const at = (path: string) => renderToStaticMarkup(
  <MemoryRouter initialEntries={[path]}><AppRoutes progress={{}} onVisit={() => {}} courseOpen={false} onCloseCourse={() => {}} /></MemoryRouter>);
const text = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const nextBtn = (html: string) => text(html.match(/<div class="nav" id="step-controls">.*?<button[^>]*class="btn primary[^"]*"[^>]*>(.*?)<\/button>/)![1]);
const live = (html: string) => text(html.match(/<p class="sr" aria-live="polite" aria-atomic="true">(.*?)<\/p>/)![1]);

const bs = LESSON_BY_ID["binary-search"];
const steps = bs.generate((bs.parse(bs.defaultText) as { ok: true; input: never }).input);

let data: Record<string, string>;
const desktop = () => {
  const mq = { matches: false, addEventListener() {}, removeEventListener() {} };
  vi.stubGlobal("window", { innerHeight: 900, innerWidth: 1440, matchMedia: () => mq });
};
beforeAll(() => {
  desktop();
  vi.stubGlobal("localStorage", { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } });
});
afterAll(() => { vi.unstubAllGlobals(); });
beforeEach(() => { data = {}; answers.clear(); caught.jumps = []; caught.keys = undefined; caught.hold = undefined; });

describe("predict on the lesson page", () => {
  beforeEach(() => { data["tracepoint-predict"] = "1"; });

  it("asks at step 2 and turns Next into Show me", () => {
    const html = at("/binary-search/2");
    expect(html).toContain('id="ask-q"');
    expect(text(html)).toContain(bs.predict!(steps, 1)!.q);
    expect(nextBtn(html)).toBe("Show me");
  });

  it("keeps step 3 hidden on the timeline while the question is open", () => {
    const html = at("/binary-search/2");
    expect(text(html)).not.toContain(steps[2].title);
    const slider = html.match(/<div class="scrub"[^>]*>/)![0];
    expect(text(slider)).not.toContain(steps[2].title);
    expect(html).toContain('aria-valuetext="Step 2 of');
    /* The question itself may name the next value, so the stop name is checked where steps are named: the timeline and Next. */
    const name = stepName(steps, 2, runOpOf(steps));
    const rail = html.match(/<div class="rail-wrap">.*?<div class="scrub-scale"/)![0];
    expect(text(rail)).not.toContain(name);
    expect(nextBtn(html)).not.toContain(name);
  });

  it("gives hidden ticks no kind colour", () => {
    const ticks = (html: string) => [...html.match(/<ol class="scrub-ticks".*?<\/ol>/)![0].matchAll(/--k:([^;"]+)/g)].map((m) => m[1]);
    const open = ticks(at("/binary-search/2"));
    for (let i = 2; i < steps.length; i++) {
      expect(open[i], `tick ${i + 1}`).toBe(kindColor(""));
      if (kindColor(steps[i].kind) !== kindColor("")) expect(open[i]).not.toBe(kindColor(steps[i].kind));
    }
    expect(open[1]).toBe(kindColor(steps[1].kind));
    const classes = (html: string) => [...html.match(/<ol class="scrub-ticks".*?<\/ol>/)![0].matchAll(/<li class="([^"]*)"/g)].map((m) => m[1].split(" "));
    const cls = classes(at("/binary-search/2"));
    for (let i = 2; i < steps.length; i++) expect(cls[i], `tick ${i + 1}`).toContain("hid");
    expect(cls[0]).not.toContain("hid");
    expect(cls[1]).not.toContain("hid");
    data["tracepoint-predict"] = "0";
    expect(ticks(at("/binary-search/2"))[2]).toBe(kindColor(steps[2].kind));
    expect(classes(at("/binary-search/2")).flat()).not.toContain("hid");
  });

  it("a right answer lands on step 3 saying Right, also in the live region", () => {
    answers.set(1, { pick: bs.predict!(steps, 1)!.answer });
    const html = at("/binary-search/3");
    expect(text(html)).toContain("Right: Right half");
    expect(live(html)).toMatch(/^Right: Right half\. Step 3 of \d+\. /);
  });

  it("a wrong answer says Not quite, with the reason", () => {
    const ask = bs.predict!(steps, 1)!;
    answers.set(1, { pick: 0 });
    const html = at("/binary-search/3");
    expect(text(html)).toContain(`Not quite. You picked Left half; it was Right half. ${ask.why}`);
    expect(live(html)).toContain("Not quite");
  });

  it("Show me leaves no result line", () => {
    answers.set(1, { pick: null });
    const html = at("/binary-search/3");
    expect(text(html)).not.toContain("Not quite");
    expect(text(html)).not.toMatch(/Right: /);
    expect(live(html)).toMatch(/^Step 3 of /);
  });

  it("going back shows the answered question and the real stop name on Next", () => {
    answers.set(1, { pick: 1 });
    const html = at("/binary-search/2");
    expect(html).not.toContain('id="ask-q" tabindex');
    expect(html).toMatch(/<li class="opt[^"]*" aria-disabled="true">/);
    expect(nextBtn(html)).toBe(`Next: ${stepName(steps, 2, runOpOf(steps))}`);
  });

  it("puts a Predict switch in the stage controls", () => {
    const ctl = at("/binary-search/2").match(/<div class="stage-ctl">.*?<\/div>/)![0];
    expect(ctl).toMatch(/<button[^>]*aria-pressed="true"[^>]*>(?:<[^>]+>)*Predict/);
    expect(ctl).toMatch(/<button[^>]*class="btn sm predict-tgl"[^>]*aria-label="Predict"/);
    expect(ctl).toMatch(/<button[^>]*class="btn sm reset"[^>]*aria-label="Reset"/);
    expect(ctl).toMatch(/<button[^>]*class="btn play"[^>]*aria-label="Play"/);
  });

  it("keeps the stage controls on one row on a phone: Predict, Reset and Play go icon-only", () => {
    const css: string = readFileSync("src/app.css", "utf8");
    const from = css.indexOf("@media (max-width: 560px) {");
    const phone = css.slice(from, css.indexOf("\n}\n", from));
    expect(phone).not.toMatch(/\.stage-ctl\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(phone).toMatch(/\.stage-ctl \.predict-tgl \.lbl, \.stage-ctl \.reset \.lbl, \.stage-ctl \.play \.lbl\s*\{[^}]*clip:/);
  });

  it("→ at an open question skips it: no answer is right or wrong, step 3 has no result line, and Play holds", () => {
    const html = at("/binary-search/2");
    expect(caught.hold).toBe(true);
    expect(timerArmed(true, true, 1, steps.length - 1, caught.hold)).toBe(false);
    caught.keys!.next();
    expect(answers.get(1)).toEqual({ pick: null });
    expect(caught.jumps).toEqual([2]);
    const next = at("/binary-search/3");
    expect(text(next)).not.toContain("Not quite");
    expect(text(next)).not.toMatch(/Right: /);
    expect(live(next)).toMatch(/^Step 3 of /);
    expect(html).toContain('id="ask-q"');
  });

  it("wires 1 to 4 and Enter only while a question is open, and lists them in the key legend", () => {
    const html = at("/binary-search/2");
    expect(caught.keys!.pick).toBeDefined();
    expect(caught.keys!.enter).toBeDefined();
    expect(caught.keys!.predict).toBeDefined();
    const legend = text(html.match(/<p class="keys">.*?<\/p>/)![0]);
    expect(legend).toContain("P predict");
    expect(legend).toContain("1–4 answer");
    expect(legend).toContain("Enter show me");
    /* A key past the last option does nothing. */
    const n = bs.predict!(steps, 1)!.options.length;
    caught.keys!.pick!(n);
    expect(answers.size).toBe(0);
    caught.keys!.pick!(n - 1);
    expect(answers.get(1)).toEqual({ pick: n - 1 });
    expect(caught.jumps).toEqual([2]);
    /* With no question open (predict off) nothing holds and the answer keys are unset. */
    data["tracepoint-predict"] = "0";
    const after = at("/binary-search/2");
    expect(caught.hold).toBe(false);
    expect(caught.keys!.pick).toBeUndefined();
    expect(caught.keys!.enter).toBeUndefined();
    expect(text(after.match(/<p class="keys">.*?<\/p>/)![0])).not.toContain("1–4 answer");
  });

  it("Enter at an open question is Show me", () => {
    at("/binary-search/2");
    caught.keys!.enter!();
    expect(answers.get(1)).toEqual({ pick: null });
    expect(caught.jumps).toEqual([2]);
  });

  it("names the step with ? and offers Show me in the phone step bar", () => {
    const mq = { matches: true, addEventListener() {}, removeEventListener() {} };
    vi.stubGlobal("window", { innerHeight: 812, innerWidth: 375, matchMedia: () => mq });
    try {
      const bar = at("/binary-search/2").match(/<nav class="stepbar".*?<\/nav>/)![0];
      expect(text(bar)).toContain("Step 2/");
      expect(bar).toContain("· <b>?</b>");
      expect(bar).toContain("<span>Show me</span>");
    } finally { desktop(); }
  });
});

describe("the predict offer", () => {
  it("shows at step 4 when predict was never offered", () => {
    expect(text(at("/binary-search/4"))).toContain("Want to guess each move before it's shown?");
    expect(text(at("/binary-search/3"))).not.toContain("Want to guess");
  });
  it("stays gone once answered, after a remount too", () => {
    data["tracepoint-predict-offered"] = "1";
    expect(text(at("/binary-search/4"))).not.toContain("Want to guess");
  });
  it("is not offered while predict is on", () => {
    data["tracepoint-predict"] = "1";
    expect(text(at("/binary-search/4"))).not.toContain("Want to guess");
  });
  it("leaves the page as it was while predict is off", () => {
    const html = at("/binary-search/2");
    expect(html).not.toContain('id="ask-q"');
    expect(nextBtn(html)).toMatch(/^Next: /);
    expect(html).toMatch(/<div class="stage-ctl">.*?aria-pressed="false"[^>]*>(?:<[^>]+>)*Predict/);
  });
});
