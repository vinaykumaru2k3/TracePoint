import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { placedAsk, ptrAt, type SortState } from "../sortkit";

/** Before a compare: does the minimum move? Before a placement: which value fills the position? */
export function predictSelection(steps: Step<SortState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind === "check") {
      const j = ptrAt(next.state, "j"), m = ptrAt(next.state, "min");
      if (j === undefined || m === undefined) return null;
      const x = next.state.a[j], min = next.state.a[m];
      if (x == null || min == null) return null;
      return yesNo(`Next, ${x} is compared with the minimum so far, ${min}. Does the minimum change?`, x < min,
        x < min ? `${x} < ${min}, so min moves to index ${j}.` : `${x} is not smaller than ${min}, so min stays at index ${m}.`);
    }
    return placedAsk(cur, next, ({ at, v }) => ({
      q: `The scan is over. Which value goes into position ${at}?`,
      pool: cur.state.a.slice(at).filter((x): x is number => x !== null),
      why: `${v} is the smallest value in a[${at}..${cur.state.a.length - 1}].`
    }));
  });
}
