import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { cellAsk } from "../dpkit";
import type { StairsState } from "./generate";

/** Before a write: what goes in ways[i]? */
export function predictClimbingStairs(steps: Step<StairsState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind !== "add") return null;
    return cellAsk(cur, next, ({ c: k }) => {
      const a = cur.state.ways[k - 1], b = cur.state.ways[k - 2];
      if (a == null || b == null) return null;
      // Mix-ups: one cell alone, the cell below doubled, or one too many. Alternate sets so the answer's slot varies.
      return {
        q: `What goes in ways[${k}]?`,
        pool: Math.floor(k / 2) % 2 ? [a, b, a + b + 1] : [b, 2 * a, a + b + 1],
        why: `${a} + ${b} = ${a + b}: the last move came from stair ${k - 1} or stair ${k - 2}.`
      };
    });
  });
}
