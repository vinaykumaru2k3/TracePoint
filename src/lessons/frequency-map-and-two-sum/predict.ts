import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { FmState } from "./generate";

/**
 * Before two-sum reads a number: is its partner already in the seen map?
 * A miss shows first as a check that names the partner, then the add; a hit goes straight to found.
 */
export function predictTwoSum(steps: Step<FmState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const k = next.state.i;
    if (next.state.phase !== "two" || k === null || k === cur.state.i) return null;
    if (next.kind !== "check" && next.kind !== "found") return null;
    const x = next.state.nums[k];
    if (x === undefined) return null;
    const need = next.state.target - x, hit = next.kind === "found";
    return yesNo(`Next, ${x} is read. It needs ${need} to reach ${next.state.target}. Is ${need} in the seen map already?`, hit,
      hit ? `${need} was seen earlier, so the pair is found.` : `${need} has not been seen yet, so ${x} is remembered instead.`);
  });
}
