import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { cellAsk } from "../dpkit";
import type { EditState } from "./generate";

/** Before a cell is filled: what goes in dp[i][j]? */
export function predictEdit(steps: Step<EditState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    if ((next.kind !== "add" && next.kind !== "check") || next.state.kind !== "grid") return null;
    const { rowHead, colHead } = next.state;
    return cellAsk(cur, next, ({ r, c }) => {
      const dp = cur.state.dp;
      const diag = dp[r - 1]?.[c - 1], up = dp[r - 1]?.[c], left = dp[r]?.[c - 1];
      if (diag == null || up == null || left == null) return null;
      const x = rowHead[r], y = colHead[c];
      const best = Math.min(diag, up, left);
      return {
        q: `Letters ${x} and ${y}. What goes in dp[${r}][${c}]?`,
        pool: [diag, best + 1, diag + 1, up + 1, left + 1, best + 2],
        why: x === y ? `${x} = ${y}, so no edit: the cell copies the diagonal ${diag}.`
          : `${x} ≠ ${y}, so 1 plus the cheapest of ${diag}, ${up} and ${left}.`
      };
    });
  });
}
