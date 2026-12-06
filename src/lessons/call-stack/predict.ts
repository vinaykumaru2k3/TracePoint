import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { CallStackState } from "./generate";

/** As the stack unwinds: fact(k) gets c back from its call, so what does it return? */
export function predictCallStack(steps: Step<CallStackState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind !== "remove") return null;
    const top = cur.state.frames[cur.state.frames.length - 1], frame = next.state.frames[next.state.frames.length - 1];
    if (!top || top.ret === null || !frame) return null;
    const c = top.ret, k = frame.k, v = Number(next.ret);
    // The other options: passing c straight back, returning k, and adding instead of multiplying.
    return pickValue(`fact(${k}) gets ${c} back. What does fact(${k}) return?`, v, [c, k, k + c],
      `fact(${k}) returns ${k} × ${c} = ${v}.`);
  });
}
