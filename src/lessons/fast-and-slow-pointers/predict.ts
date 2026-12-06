import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { FsState } from "./generate";

/**
 * After slow's step and before fast's two steps: do they meet?
 * Every round asks once, since the meeting is the point of the lesson.
 */
export function predictFastSlow(steps: Step<FsState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (cur, next) => {
    const { vals, slow, fast } = cur.state;
    if (cur.state.moved !== "slow" || slow === null || fast === null) return null;
    if (next.state.moved !== "fast" || next.state.fast === null) return null;
    const meet = next.kind === "found";
    const land = vals[next.state.fast];
    return yesNo(`slow is on ${vals[slow]}. fast jumps two nodes from ${vals[fast]}. Do they meet?`, meet,
      meet ? `fast lands on ${land}, the node slow is on, so they meet and there is a cycle.` : `fast lands on ${land}, not on slow's node, so the race goes on.`);
  });
}
