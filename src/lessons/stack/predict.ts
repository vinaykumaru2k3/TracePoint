import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { StackState } from "./generate";

/** Before pop or peek on a non-empty stack: which value comes back? */
export function predictStack(steps: Step<StackState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const items = cur.state.items.map((x) => x.v);
    if ((next.kind !== "remove" && next.kind !== "peek") || items.length === 0 || !next.op) return null;
    const v = Number(next.ret);
    // The other options: the oldest value, and the one under the top.
    return pickValue(`Next: ${next.op}. Which value comes back?`, v, [items[0], items[items.length - 2]].filter((x): x is number => x !== undefined),
      `The top is the newest value, ${v}. A stack hands back the last value in.`);
  });
}
