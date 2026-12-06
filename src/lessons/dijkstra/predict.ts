import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { distText, flagged, weightOf } from "../graphkit";
import type { DijkstraState } from "./generate";

/** Before an edge is relaxed: does the distance at its far end drop? */
export function predictDijkstra(steps: Step<DijkstraState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if (next.kind !== "add" && next.kind !== "check") return null;
    const u = flagged(next.state, "here"), x = flagged(next.state, "next");
    if (u === undefined || x === undefined) return null;
    // An edge back to a settled node can never win, so it is not worth a question.
    if (next.state.nodes.find((n) => String(n.v) === x)?.state === "visited") return null;
    const w = weightOf(next.state, u, x), d = cur.state.dist[u], was = cur.state.dist[x];
    if (w === undefined || !Number.isFinite(d)) return null;
    const drops = next.state.dist[x] < was;
    return yesNo(`${u} is settled at ${d}, and the edge ${u}-${x} costs ${w}. Does dist[${x}] drop?`, drops,
      drops ? `${d} + ${w} = ${d + w}, less than ${distText(was)}, so dist[${x}] drops to ${d + w}.`
        : `${d} + ${w} = ${d + w} is not less than ${was}, so ${x} keeps ${was}.`);
  });
}
