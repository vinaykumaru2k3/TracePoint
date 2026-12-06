import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import { childrenOf, stripAt } from "../treekit";
import type { SegState } from "./generate";

const TAKE = "Take its sum whole", SKIP = "Skip it: no overlap", SPLIT = "Split into both halves";

/** Before a query visit: take, skip or split? Before a sum is built or fixed: what does the node store? */
export function predictSegment(steps: Step<SegState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    const visit = next.op?.match(/^visit (\d+)\.\.(\d+)$/);
    if (visit) {
      const l = Number(visit[1]), r = Number(visit[2]);
      const ql = stripAt(next.state, "l"), qr = stripAt(next.state, "r");
      const x = next.state.nodes.find((n) => n.tag === `${l}..${r}`);
      if (ql === undefined || qr === undefined || !x) return null;
      const truth = next.kind === "move" ? SPLIT : x.state === "found" ? TAKE : x.state === "stale" ? SKIP : null;
      if (!truth) return null;
      const why = truth === TAKE ? `Every position of ${l}..${r} lies inside ${ql}..${qr}, so its stored sum counts as it is.`
        : truth === SKIP ? `${l}..${r} shares no position with ${ql}..${qr}, so it adds nothing.`
          : `${l}..${r} is only partly inside ${ql}..${qr}, so its stored sum cannot be used.`;
      return makeAsk(`Query ${ql}..${qr} reaches the node for ${l}..${r}. What happens there?`, [TAKE, SKIP, SPLIT], truth, why);
    }
    const sum = next.op?.match(/^(sum|fix) (\d+)\.\.(\d+)$/);
    if (!sum || next.kind !== "add") return null;
    const x = next.state.nodes.find((n) => n.tag === `${sum[2]}..${sum[3]}`);
    const kids = x ? childrenOf(next.state, x.id) : [];
    if (!x || kids.length !== 2) return null;
    const truth = next.state.t[x.id - 1], [L, R] = kids.map((k) => Number(k.v));
    const before = cur.state.t[x.id - 1];
    if (truth == null) return null;
    return pickValue(`What sum does the node for ${x.tag} store now?`, truth, [...(before == null ? [] : [before]), L, R, Math.abs(L - R)],
      `It adds its two halves: ${L} + ${R} = ${truth}.`);
  });
}
