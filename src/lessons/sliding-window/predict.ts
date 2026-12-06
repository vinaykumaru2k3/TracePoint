import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { WindowState } from "./generate";

/** Before the window slides: does the new sum beat the best? */
export function predictWindow(steps: Step<WindowState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (cur, next) => {
    if (next.kind !== "move" || cur.state.best === null || next.state.out < 0) return null;
    const { nums, hi, out, sum, improved } = next.state;
    const add = nums[hi], drop = nums[out], best = cur.state.best;
    if (add === undefined || drop === undefined) return null;
    return yesNo(`Next, ${add} enters the window and ${drop} leaves. The sum is ${cur.state.sum}. Does the new sum beat the best, ${best}?`, improved,
      `${cur.state.sum} + ${add} - ${drop} = ${sum}, ${improved ? "more than" : "not more than"} ${best}.`);
  });
}
