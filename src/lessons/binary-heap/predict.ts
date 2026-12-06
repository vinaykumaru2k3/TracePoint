import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { stripAt } from "../treekit";
import type { HeapState } from "./generate";

/** Before each sift compare: does the item swap with its parent (push) or a child (pop)? The truth is whether the array changes. */
export function predictHeap(steps: Step<HeapState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if ((next.kind !== "check" && next.kind !== "move") || next.op !== cur.op) return null;
    const k = stripAt(cur.state, "i");
    const a = cur.state.a;
    if (k === undefined || a[k] === undefined) return null;
    const v = a[k];
    const swaps = next.state.a.some((x, j) => x !== a[j]);
    if (cur.op?.startsWith("push")) {
      if (k === 0) return null;
      const p = a[(k - 1) >> 1];
      return yesNo(`${v} sits at a[${k}], below its parent ${p}. Does ${v} swap up?`, swaps,
        swaps ? `${v} < ${p}, so the smaller item moves above its parent.` : `${p} <= ${v}, so the heap rule already holds here.`);
    }
    if (cur.op !== "pop()" || cur.kind === "peek") return null;
    const kids = [2 * k + 1, 2 * k + 2].filter((j) => j < a.length).map((j) => a[j]);
    if (!kids.length) return null;
    const least = Math.min(...kids);
    return yesNo(`${v} sits at a[${k}] with ${kids.length === 1 ? "child" : "children"} ${kids.join(" and ")}. Does ${v} swap down?`, swaps,
      swaps ? `The smaller child ${least} is less than ${v}, so they swap.` : `${v} is no larger than ${kids.join(" or ")}, so it stays.`);
  });
}
