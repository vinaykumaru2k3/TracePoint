import type { Ask, Step } from "../../engine/types";
import { pickSorted, pickValue, spaced } from "../askkit";
import { childAsk } from "../trie/predict";
import { trieFind } from "../treekit";
import type { AcState } from "./generate";

/** While building: how many new nodes? On the walk: is the letter there? While collecting: which word joins next? */
export function predictAc(steps: Step<AcState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const ins = next.op?.match(/^insert\("([a-z]+)"\)$/);
    if (ins) {
      const w = ins[1];
      let shared = 0;
      while (shared < w.length && trieFind(cur.state, w.slice(0, shared + 1))) shared++;
      const made = next.state.size - cur.state.size;
      const pool = Array.from({ length: w.length + 1 }, (_, k) => w.length - k);
      return pickValue(`insert("${w}"): how many new nodes does it add?`, made, [w.length - shared + 1, w.length - shared - 1, w.length, ...pool].filter((k) => k >= 0 && k <= w.length),
        shared === w.length ? `"${w}" already has a full path of nodes, so none is added.`
          : shared ? `"${w.slice(0, shared)}" already has nodes, so only the ${w.length - shared} letter${w.length - shared === 1 ? "" : "s"} after it ${w.length - shared === 1 ? "needs a node" : "need nodes"}.`
          : `No letter of "${w}" is stored yet, so each of its ${w.length} letters gets a node.`);
    }
    if (next.state.phase === "walk" || (next.kind === "empty" && next.state.phase === "done")) {
      return childAsk(cur.state, next, "walk", next.op ?? "complete", next.state.prefix);
    }
    if (next.state.phase !== "collect" || next.kind !== "found" || next.ret !== undefined) return null;
    const p = next.state.prefix, had = new Set(cur.state.out);
    const left = next.state.nodes.flatMap((n) => (n.tag && n.tag.startsWith(p) && !had.has(n.tag) ? [n.tag] : []));
    const truth = next.state.out[next.state.out.length - 1];
    if (left.length < 2 || truth === undefined) return null;
    return pickSorted(`Below "${p}", which word joins the list next?`, truth, left,
      `Children are visited in letter order, so "${truth}" comes first among the words left.`);
  });
}
