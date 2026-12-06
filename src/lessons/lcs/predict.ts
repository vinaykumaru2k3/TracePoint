import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { cellAsk } from "../dpkit";
import type { LcsState } from "./generate";

/** Before a cell is filled: what goes in dp[i][j]? */
export function predictLcs(steps: Step<LcsState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if ((next.kind !== "add" && next.kind !== "check") || next.state.kind !== "grid") return null;
    const { rowHead, colHead } = next.state;
    return cellAsk(cur, next, ({ r, c }) => {
      const dp = cur.state.dp;
      const diag = dp[r - 1]?.[c - 1], up = dp[r - 1]?.[c], left = dp[r]?.[c - 1];
      if (diag == null || up == null || left == null) return null;
      const x = rowHead[r], y = colHead[c];
      const same = x === y;
      return {
        q: `Letters ${x} and ${y}. What goes in dp[${r}][${c}]?`,
        pool: [diag + 1, Math.max(up, left), diag, Math.min(up, left), Math.max(up, left) + 1],
        why: same ? `${x} = ${y}, so the cell takes the diagonal ${diag} plus 1.` : `${x} ≠ ${y}, so the cell takes the larger of up ${up} and left ${left}.`
      };
    });
  });
}
