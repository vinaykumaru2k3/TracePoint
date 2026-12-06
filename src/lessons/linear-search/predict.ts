import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { LinearState } from "./generate";

/** Before a cell is checked: does the search stop there? */
export function predictLinear(steps: Step<LinearState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (_cur, next) => {
    if (next.kind !== "check" && next.kind !== "found") return null;
    const { nums, i: k, target } = next.state;
    const v = nums[k];
    if (v === undefined) return null;
    const stops = next.kind === "found";
    return yesNo(`Next, a[${k}] is checked. Does the search for ${target} stop there?`, stops,
      stops ? `a[${k}] is ${v}, the target, so the search returns ${k}.` : `a[${k}] is ${v}, not ${target}, so the search moves on.`);
  });
}
