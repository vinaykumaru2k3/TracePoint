import type { Ask, Step } from "../../engine/types";
import { leftRight, spaced } from "../askkit";
import { activeNode } from "../treekit";
import type { BstState } from "./generate";

/**
 * Asked one move before a compare, since the compare's own text names the side.
 * The truth is the key against the node drawn active in that compare.
 */
export function predictBst(steps: Step<BstState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (_cur, next) => {
    if (next.kind !== "check" && next.kind !== "empty") return null;
    const m = next.op?.match(/^(insert|search|delete)\((-?\d+)\)$/);
    // The successor walk of a delete carries an "s" flag: its compares are not against the key.
    if (!m || next.state.ptrs.some((p) => p.label === "s")) return null;
    const v = Number(m[2]), x = activeNode(next.state);
    if (!x || typeof x.v !== "number" || x.v === v) return null;
    const left = v < x.v;
    return leftRight(`${m[1]}(${v}) compares ${v} with ${x.v} next. Which way does it go?`, left ? "left" : "right",
      left ? `${v} < ${x.v}, and smaller keys always sit in the left subtree.` : `${v} > ${x.v}, and larger keys always sit in the right subtree.`);
  });
}
