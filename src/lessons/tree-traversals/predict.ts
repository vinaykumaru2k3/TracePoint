import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import { childrenOf } from "../treekit";
import type { Order, TravState } from "./generate";

const NAME: Record<Order, string> = { pre: "Pre-order", in: "In-order", post: "Post-order", level: "Level order" };

/** Before a node is written: which one is it? The truth is the value newly at the end of out. */
export function predictTraversal(steps: Step<TravState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    const o = next.state.order;
    if (next.kind !== "add" || !o || cur.state.order !== o) return null;
    const truth = next.state.out[next.state.out.length - 1];
    const x = next.state.nodes.find((n) => n.v === truth);
    if (truth === undefined || !x) return null;
    const left = childrenOf(next.state, x.id).find((k) => k.col < x.col);
    const leaf = childrenOf(next.state, x.id).length === 0;
    const written = new Set(cur.state.out);
    const pool = [...cur.state.queue, ...cur.state.stack.slice().reverse(), ...next.state.nodes.map((n) => Number(n.v))].filter((v) => !written.has(v));
    const why = o === "level" ? `${truth} is at the front of the queue, so it leaves next.`
      : o === "pre" ? `${truth} is the next node the walk reaches, and pre-order writes a node on arrival.`
        : o === "in" ? (left ? `The left subtree of ${truth} is finished, so ${truth} comes next.` : `${truth} has no left child, so it is written as soon as the walk reaches it.`)
          : leaf ? `${truth} is a leaf, so it has no subtrees to wait for.` : `Both subtrees of ${truth} are finished, so ${truth} is written now.`;
    return pickValue(`${NAME[o]}: which node is written next?`, truth, pool, why);
  });
}
