import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { PrefixState } from "./generate";

/** Before a prefix cell is written: its value. Before a query: what it returns. */
export function predictPrefix(steps: Step<PrefixState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const { nums, p } = next.state;
    if (next.kind === "add") {
      const k = p.findIndex((v, j) => v !== null && cur.state.p[j] === null);
      const before = p[k - 1], a = nums[k - 1], v = p[k];
      if (k < 1 || before == null || a === undefined || v == null) return null;
      const after = nums[k];
      return pickValue(`Next, p[${k}] is written. What value goes in?`, v,
        [before, a, ...(after === undefined ? [] : [before + after])],
        `p[${k}] = p[${k - 1}] + a[${k - 1}] = ${before} + ${a} = ${v}.`);
    }
    if (next.kind !== "found" || !next.state.q || next.ret === undefined) return null;
    const [l, r] = next.state.q;
    const hiP = p[r + 1], loP = p[l], shortP = p[r], loNext = p[l + 1];
    if (hiP == null || loP == null || shortP == null || loNext == null) return null;
    return pickValue(`Next, sum(${l}, ${r}) is asked. What does it return?`, Number(next.ret),
      [shortP - loP, hiP - loNext, hiP],
      `sum(${l}, ${r}) = p[${r + 1}] - p[${l}] = ${hiP} - ${loP} = ${hiP - loP}.`);
  });
}
