import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { QueueState } from "./generate";

/** Before poll or peek on a non-empty queue: which value comes back? */
export function predictQueue(steps: Step<QueueState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const items = cur.state.items.map((x) => x.v);
    if ((next.kind !== "remove" && next.kind !== "peek") || items.length === 0 || !next.op) return null;
    const v = Number(next.ret);
    // The other options: the newest value at the rear, and the one behind the front.
    return pickValue(`Next: ${next.op}. Which value comes back?`, v, [items[items.length - 1], items[1]].filter((x): x is number => x !== undefined),
      `The front is the oldest value, ${v}. A queue hands back the first value in.`);
  });
}
