import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { placedAsk, type SortState } from "../sortkit";

/** Before a leftover copy (a take that follows no compare): which value goes into tmp? */
export function predictMerge(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind !== "add" || cur.kind === "check") return null;
    return placedAsk(cur, next, ({ row, v }) => {
      const from = cur.state.auxAt ?? 0, len = cur.state.aux?.length ?? 0;
      if (row !== "aux" || !len) return null;
      const range = cur.state.a.slice(from, from + len).filter((x): x is number => x !== null);
      // Values still waiting to be copied come first: the ones already in tmp are weaker mix-ups.
      const waiting = range.slice();
      for (const t of cur.state.aux ?? []) {
        const k = t === null ? -1 : waiting.indexOf(t);
        if (k >= 0) waiting.splice(k, 1);
      }
      return {
        q: "Which value goes into tmp next?",
        pool: [...waiting, ...range],
        why: `One half has run out, so ${v} from the other half is copied across in order.`
      };
    });
  });
}
