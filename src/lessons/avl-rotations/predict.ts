import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { childrenOf } from "../treekit";
import type { AvlState, Case } from "./generate";

const NONE = "No rotation";
const LABEL: Record<Case, string> = {
  LL: "Rotate right at the top (LL)",
  RR: "Rotate left at the top (RR)",
  LR: "Left at the child, then right (LR)",
  RL: "Right at the child, then left (RL)"
};

/**
 * Asked at the last compare, before the leaf is attached: the attach step draws the new balance factors.
 * The truth is read from those factors: the lowest node at +2 or -2, and which side of its heavy child the key went.
 */
export function predictAvl(steps: Step<AvlState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (cur.kind !== "check" || next.kind !== "add" || next.op !== cur.op) return null;
    const m = next.op?.match(/^insert\((-?\d+)\)$/);
    // Below three nodes no insert can tip a balance factor to 2, so there is nothing to decide.
    if (!m || next.state.nodes.length < 3) return null;
    const v = Number(m[1]);
    const tilted = next.state.nodes.filter((n) => n.tag === "bf +2" || n.tag === "bf -2").sort((a, b) => b.depth - a.depth);
    const z = tilted[0];
    let truth: Case | null = null;
    let why = `After ${v} goes in, every balance factor stays between -1 and +1.`;
    if (z) {
      const heavy = z.tag === "bf +2" ? "left" : "right";
      const kids = childrenOf(next.state, z.id);
      const child = heavy === "left" ? kids.find((k) => k.col < z.col) : kids.find((k) => k.col > z.col);
      if (!child || typeof child.v !== "number") return null;
      const went = v < child.v ? "left" : "right";
      truth = heavy === "left" ? (went === "left" ? "LL" : "LR") : (went === "right" ? "RR" : "RL");
      why = `${z.v} reaches ${z.tag?.slice(3)}, its ${heavy} side is heavy, and ${v} went ${went} of ${child.v}: the ${truth} case.`;
    }
    const cases: Case[] = truth === "RL" ? ["LL", "RR", "RL"] : ["LL", "RR", "LR"];
    return makeAsk(`${v} is about to attach as a leaf. What fix does the tree need?`,
      [NONE, ...cases.map((c) => LABEL[c])], truth ? LABEL[truth] : NONE, why);
  });
}
