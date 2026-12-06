import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { placedAsk, type SortState } from "../sortkit";

/** Before a write: which value comes out of the counters next? */
export function predictCounting(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind !== "move") return null;
    const count = cur.state.aux ?? [];
    const values = count.map((_, v) => v);
    return placedAsk(cur, next, ({ at, v }) => ({
      q: `Which value is written to a[${at}] next?`,
      pool: [...values.filter((x) => (count[x] ?? 0) > 0), ...values],
      why: `${v} is the smallest value whose counter is above 0.`
    }));
  });
}
