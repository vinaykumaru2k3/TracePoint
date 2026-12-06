import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced, yesNo } from "../askkit";
import { flagged, weightOf } from "../graphkit";
import type { MstState } from "./generate";

/** Kruskal: before an edge is tried, is it kept? Prim: before the tree grows, which node joins? */
export function predictMst(steps: Step<MstState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    const u = flagged(next.state, "from"), v = flagged(next.state, "to");
    if (u === undefined || v === undefined) return null;
    const w = weightOf(next.state, u, v);
    if (w === undefined) return null;
    if (next.op === "kruskal()" && cur.op === "kruskal()") {
      // The cheapest edge is always kept, so the first try is not worth a question.
      if (!cur.state.kept.length) return null;
      const kept = next.state.kept.length > cur.state.kept.length;
      const ru = cur.state.root[u], rv = cur.state.root[v];
      return yesNo(`Kruskal tries ${u}-${v} next, with weight ${w}. Is it kept?`, kept,
        ru === rv ? `${u} and ${v} are both in set ${ru}, so the edge would close a loop.`
          : `${u} is in set ${ru} and ${v} in set ${rv}, so the edge joins two pieces.`);
    }
    if (!next.op?.startsWith("prim(") || !cur.op?.startsWith("prim(") || next.kind !== "add") return null;
    // In Prim's steps only tree nodes carry a state, so the unmarked nodes are the ones outside.
    const outside = new Set(cur.state.nodes.filter((n) => n.state === undefined).map((n) => String(n.v)));
    const byHeap = (cur.state.strip?.tiles ?? []).flatMap((t) => String(t.v ?? "").split(":")[0].split("")).filter((x) => outside.has(x));
    return pickSorted("Which node does Prim add to the tree next?", v, [...byHeap, ...outside],
      `${u}-${v}, weight ${w}, is the cheapest heap edge that reaches a node outside the tree.`);
  });
}
