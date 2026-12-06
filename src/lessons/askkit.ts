import { makeAsk } from "../engine/ask";
import type { Ask, Step } from "../engine/types";

/** A Yes / No question. Yes always comes first, so the slot follows the answer, not the template. */
export const yesNo = (q: string, truth: boolean, why: string): Ask | null =>
  makeAsk(q, ["Yes", "No"], truth ? "Yes" : "No", why);

/** The truth plus up to 3 distinct other values from `pool`, taken in pool order (put the likeliest mix-ups first). */
export function pickValue(q: string, truth: string | number, pool: (string | number)[], why: string): Ask | null {
  const others: (string | number)[] = [];
  for (const v of pool) {
    if (others.length === 3) break;
    if (String(v) !== String(truth) && !others.some((o) => String(o) === String(v))) others.push(v);
  }
  return makeAsk(q, [truth, ...others], truth, why);
}

/** A Left / Right question. Left always comes first. */
export const leftRight = (q: string, truth: "left" | "right", why: string): Ask | null =>
  makeAsk(q, ["Left", "Right"], truth === "left" ? "Left" : "Right", why);

/**
 * Asks at most once every `gap` moves, so a run is not one question per step.
 * Scans the moves from the start: a move gets its question when `build` returns one and the last
 * asked move is at least `gap` moves back. Moves into the last step (the recap) are never asked.
 */
export function spaced<S>(steps: Step<S>[], i: number, gap: number, build: (cur: Step<S>, next: Step<S>) => Ask | null): Ask | null {
  let last = -Infinity;
  for (let k = 1; k <= i && k + 1 < steps.length - 1; k++) {
    if (k - last < gap) continue;
    const ask = build(steps[k], steps[k + 1]);
    if (!ask) continue;
    if (k === i) return ask;
    last = k;
  }
  return null;
}

/**
 * Like `pickValue`, but the options are sorted as text (letters, lists), so the truth's slot follows the
 * values and not the template. Numbers are sorted by `makeAsk` already; use this for names.
 */
export function pickSorted(q: string, truth: string, pool: string[], why: string): Ask | null {
  const opts = [truth];
  for (const v of pool) {
    if (opts.length === 4) break;
    if (!opts.includes(v)) opts.push(v);
  }
  return makeAsk(q, opts.sort(byCodePoint), truth, why);
}

/** Code-point order for option text, so the slots are the same in every locale. */
export const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
