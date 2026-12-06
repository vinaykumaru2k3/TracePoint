import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { ptrAt, type SortState } from "../sortkit";

/** Before a compare with the key: does the value shift right? */
export function predictInsertion(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (_cur, next) => {
    if (next.kind !== "check") return null;
    const j = ptrAt(next.state, "j");
    const key = next.state.aux?.[0];
    if (j === undefined || key == null) return null;
    const v = next.state.a[j];
    if (v == null) return null;
    return yesNo(`Next, ${v} is compared with the key ${key}. Does ${v} shift right?`, v > key,
      v > key ? `${v} > ${key}, so ${v} slides right and the gap moves left.` : `${v} <= ${key}, so the key drops in right after it.`);
  });
}
