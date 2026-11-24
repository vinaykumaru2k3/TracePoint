import type { Ask, Lesson, Step } from "./types";

export const OPTION_MAX = 60;

/** Builds a predict question. Options are stringified and de-duplicated (first wins);
 *  all-numeric options are sorted ascending. Null when the question is not well formed. */
export function makeAsk(q: string, options: (string | number)[], truth: string | number, why: string): Ask | null {
  if (!q) return null;
  const opts = [...new Set(options.map(String))];
  if (opts.length < 2 || opts.length > 4) return null;
  if (opts.some(o => o.length > OPTION_MAX)) return null;
  if (opts.every(o => o.trim() !== "" && Number.isFinite(Number(o)))) opts.sort((a, b) => Number(a) - Number(b));
  const answer = opts.indexOf(String(truth));
  if (answer < 0) return null;
  return { q, options: opts, answer, why };
}

/** The question for the move i → i+1, or null: step 0 is the problem and the last move leads to the recap. */
export function predictAt<S>(lesson: Pick<Lesson<unknown, S>, "predict">, steps: Step<S>[], i: number): Ask | null {
  if (!lesson.predict || i < 1 || i + 1 >= steps.length - 1) return null;
  return lesson.predict(steps, i);
}

export function askCount<S>(lesson: Pick<Lesson<unknown, S>, "predict">, steps: Step<S>[]): number {
  let n = 0;
  for (let i = 0; i < steps.length; i++) if (predictAt(lesson, steps, i)) n++;
  return n;
}
