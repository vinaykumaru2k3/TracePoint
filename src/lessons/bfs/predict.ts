import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced, yesNo } from "../askkit";
import { flagged } from "../graphkit";
import type { BfsState } from "./generate";

/** Before a node leaves the queue: which one? Before a neighbour is looked at: is it new? */
export function predictBfs(steps: Step<BfsState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if (next.kind === "remove") {
      const q = cur.state.queue;
      const out = q.find((x) => !next.state.queue.includes(x));
      if (out === undefined || q.length < 2) return null;
      return pickSorted("Which node leaves the queue next?", out, [q[q.length - 1], ...q],
        `${out} has waited longest, at the front of the queue, so it comes out first.`);
    }
    if (next.kind !== "add" && next.kind !== "check") return null;
    const u = flagged(next.state, "here"), x = flagged(next.state, "next");
    if (u === undefined || x === undefined) return null;
    const was = cur.state.dist[x], now = next.state.dist[x];
    const fresh = was < 0 && now >= 0;
    return yesNo(`${u} looks at its neighbour ${x}. Is ${x} new to the search?`, fresh,
      fresh ? `${x} had no distance yet, so it gets ${now - 1} + 1 = ${now} and joins the queue.`
        : `${x} already has distance ${was}, so it is skipped.`);
  });
}
