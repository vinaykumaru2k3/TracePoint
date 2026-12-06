import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { ptrAt, type SortState } from "../sortkit";

/** Before a compare: do the two neighbours swap? */
export function predictBubble(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (_cur, next) => {
    if (next.kind !== "check") return null;
    const j = ptrAt(next.state, "j");
    if (j === undefined) return null;
    const x = next.state.a[j], y = next.state.a[j + 1];
    if (x == null || y == null) return null;
    return yesNo(`Next, ${x} and ${y} are compared. Do they swap?`, x > y,
      x > y ? `${x} > ${y}, so the larger value moves right.` : `${x} <= ${y}, so the pair is in order and stays.`);
  });
}
