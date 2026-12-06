import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced, yesNo } from "../askkit";
import { flagged } from "../graphkit";
import type { TopoState } from "./generate";

/** Before a node is placed: which one? Before an arrow is removed: is its end node free now? */
export function predictTopo(steps: Step<TopoState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if (next.kind === "remove") {
      const order = next.state.order;
      if (order.length !== cur.state.order.length + 1) return null;
      const x = order[order.length - 1];
      const waiting = cur.state.nodes.map((n) => String(n.v)).filter((y) => !cur.state.order.includes(y) && !cur.state.queue.includes(y))
        .sort((a, b) => cur.state.indeg[a] - cur.state.indeg[b]);
      return pickSorted("Which node is placed next?", x, [...cur.state.queue, ...waiting],
        `${x} has in-degree 0 and is at the front of the queue, so it goes next.`);
    }
    if (next.kind !== "add" && next.kind !== "check") return null;
    const u = flagged(next.state, "here"), x = flagged(next.state, "next");
    if (u === undefined || x === undefined) return null;
    const was = cur.state.indeg[x], now = next.state.indeg[x];
    return yesNo(`The arrow ${u} → ${x} is removed. Is ${x} free to join the queue?`, now === 0,
      now === 0 ? `${x}'s in-degree drops from ${was} to 0, so nothing it needs is left unplaced.`
        : `${x}'s in-degree drops from ${was} to ${now}, so it still waits.`);
  });
}
