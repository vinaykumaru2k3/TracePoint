import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { cellAsk } from "../dpkit";
import type { KnapState } from "./generate";

/** Before a cell is filled: what goes in dp[i][w]? */
export function predictKnapsack(steps: Step<KnapState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if (next.kind !== "add" && next.kind !== "check") return null;
    if (next.state.kind !== "grid") return null;
    const rowHead = next.state.rowHead;
    return cellAsk(cur, next, ({ r, c: w }) => {
      const [wt, val] = (rowHead[r] ?? "").split(":").map(Number);
      const dp = cur.state.dp;
      const skip = dp[r - 1]?.[w], left = dp[r]?.[w - 1];
      if (skip == null || !Number.isFinite(wt) || !Number.isFinite(val)) return null;
      const fits = wt <= w;
      const room = fits ? dp[r - 1]?.[w - wt] : null;
      const take = fits && room != null ? val + room : null;
      const why = take === null ? `Item ${r} weighs ${wt}, more than room ${w}, so the cell copies the one above: ${skip}.`
        : take > skip ? `Taking item ${r} gives ${val} + ${room} = ${take}, more than skipping it (${skip}).`
          : `Taking item ${r} gives ${take}, not more than ${skip}, so the cell copies the one above.`;
      return {
        q: `Item ${r} weighs ${wt} and is worth ${val}. What goes in dp[${r}][${w}]?`,
        pool: [skip, ...(take === null ? [] : [take]), val, ...(left == null ? [] : [left]), skip + val],
        why
      };
    });
  });
}
