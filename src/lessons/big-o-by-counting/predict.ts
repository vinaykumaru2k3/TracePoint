import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { BigOState } from "./generate";

const pair = (i: number, j: number) => `a[${i}] and a[${j}]`;

/** In the nested loop: which pair is compared next? j runs to the end before i moves up. */
export function predictBigO(steps: Step<BigOState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (cur, next) => {
    const a = cur.state, b = next.state;
    if (a.part !== "dup" || b.part !== "dup" || a.i < 0 || b.i < 0) return null;
    const n = a.nums.length;
    return makeAsk(`${pair(a.i, a.j)} were compared. Which pair is compared next?`,
      [pair(a.i, a.j + 1), pair(a.i + 1, a.i + 2), pair(a.i + 1, a.j + 1)], pair(b.i, b.j),
      b.i === a.i ? `j moves on, since a[${a.j + 1}] is still inside the array of ${n}.`
        : `j reached the end, so i moves up to ${b.i} and j starts again one past it.`);
  });
}
