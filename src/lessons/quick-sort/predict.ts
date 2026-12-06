import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced, yesNo } from "../askkit";
import { ptrAt, type SortState } from "../sortkit";

/** Before a compare: does the value join the left part? Before the pivot lands: which index? */
export function predictQuick(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind === "check") {
      const j = ptrAt(next.state, "j"), hi = ptrAt(next.state, "pivot");
      if (j === undefined || hi === undefined) return null;
      const x = next.state.a[j], pivot = next.state.a[hi];
      if (x == null || pivot == null) return null;
      return yesNo(`Next, ${x} is compared with the pivot ${pivot}. Does ${x} join the left part?`, x < pivot,
        x < pivot ? `${x} < ${pivot}, so it belongs left of the pivot.` : `${x} is not smaller than ${pivot}, so it stays where it is.`);
    }
    if (next.kind !== "found" || !next.op?.startsWith("pivot at")) return null;
    const p = Object.keys(next.state.marks).map(Number).find((k) => next.state.marks[k] === "found");
    const hi = ptrAt(cur.state, "pivot");
    if (p === undefined || hi === undefined) return null;
    const pivot = cur.state.a[hi];
    const n = cur.state.a.length;
    return pickValue(`Which index does the pivot ${pivot} land at?`, p, [hi, p - 1, p + 1].filter((k) => k >= 0 && k < n),
      `The pivot lands right after the values smaller than it, at index ${p}.`);
  });
}
