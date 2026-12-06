import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { TwoPtrState } from "./generate";

const OUTCOMES = ["lo moves right", "hi moves left", "Stop: the pair is found"];

/** Before a pair is summed: which pointer moves, or is it the pair? */
export function predictTwoPointers(steps: Step<TwoPtrState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (_cur, next) => {
    if (next.kind !== "check" && next.kind !== "found") return null;
    const { nums, lo, hi, target, sum } = next.state;
    const x = nums[lo], y = nums[hi];
    if (x === undefined || y === undefined || sum === null) return null;
    const truth = next.kind === "found" ? OUTCOMES[2] : next.state.moved === "lo" ? OUTCOMES[0] : next.state.moved === "hi" ? OUTCOMES[1] : null;
    if (!truth) return null;
    const why = truth === OUTCOMES[2] ? `${x} + ${y} = ${target}, so the pair is found.`
      : truth === OUTCOMES[0] ? `${x} + ${y} = ${sum}, less than ${target}, so the smaller value is ruled out.`
        : `${x} + ${y} = ${sum}, more than ${target}, so the larger value is ruled out.`;
    return makeAsk(`Next, ${x} + ${y} is compared with the target ${target}. What happens?`, OUTCOMES, truth, why);
  });
}
