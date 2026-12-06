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
    // i moves on with j left alone, j moves on, j restarts with i left alone, i moves on with j restarting.
    // Only real pairs (i < j < n) are offered, so no option names a cell past the end.
    const opts = ([[a.i + 1, a.j], [a.i, a.j + 1], [a.i, a.i + 1], [a.i + 1, a.i + 2]] as const)
      .filter(([x, y]) => x < y && y < n).map(([x, y]) => pair(x, y));
    return makeAsk(`${pair(a.i, a.j)} were compared. Which pair is compared next?`, opts, pair(b.i, b.j),
      b.i === a.i ? `j moves on, since a[${a.j + 1}] is still inside the array of ${n}.`
        : `j reached the end, so i moves up to ${b.i} and j starts again one past it.`);
  });
}
