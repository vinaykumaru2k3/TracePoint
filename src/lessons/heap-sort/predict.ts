import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { stripAt } from "../treekit";
import type { HsState } from "./generate";

/** Before each sift-down compare: does the item swap with its larger child? The truth is the swap count. */
export function predictHeapSort(steps: Step<HsState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if ((next.kind !== "check" && next.kind !== "move") || !next.op?.startsWith("siftDown")) return null;
    const at = stripAt(next.state, "i");
    if (at === undefined) return null;
    // A swap step flags the child the item moved into; its parent is where the compare happened.
    const k = next.kind === "move" ? (at - 1) >> 1 : at;
    const a = cur.state.a, heap = next.state.heap;
    const kids = [2 * k + 1, 2 * k + 2].filter((j) => j < heap).map((j) => a[j]);
    if (!kids.length || a[k] === undefined) return null;
    const v = a[k], big = Math.max(...kids);
    const swaps = next.state.swaps > cur.state.swaps;
    return yesNo(`Sift down ${v} at a[${k}], with ${kids.length === 1 ? "child" : "children"} ${kids.join(" and ")}. Does ${v} swap down?`, swaps,
      swaps ? `The larger child ${big} is bigger than ${v}, so they swap.` : `${v} is at least as large as ${kids.join(" and ")}, so it stays.`);
  });
}
