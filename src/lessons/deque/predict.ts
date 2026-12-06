import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { DequeState } from "./generate";

/** Before a pop or peek on a non-empty deque: which value comes back? The options are the same for both ends. */
export function predictDeque(steps: Step<DequeState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const items = cur.state.items.map((x) => x.v);
    if ((next.kind !== "remove" && next.kind !== "peek") || items.length === 0 || !next.op) return null;
    const v = Number(next.ret);
    const front = next.op.toLowerCase().includes("front");
    const ends = [items[0], items[items.length - 1], items[1], items[items.length - 2]].filter((x): x is number => x !== undefined);
    return pickValue(`Next: ${next.op}. Which value comes back?`, v, ends,
      `${next.op} works at the ${front ? "front" : "back"}, where ${v} sits.`);
  });
}
