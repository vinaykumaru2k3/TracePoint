import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { GreedyState } from "./generate";

/** Before an interval is looked at: is it taken? */
export function predictGreedy(steps: Step<GreedyState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (cur, next) => {
    if ((next.kind !== "add" && next.kind !== "check") || next.state.kind !== "grid" || next.state.seen !== cur.state.seen + 1) return null;
    const name = next.state.rowHead[next.state.seen - 1];
    const start = Number(name?.split("-")[0]);
    if (!name || !Number.isFinite(start)) return null;
    const last = cur.state.lastEnd;
    const taken = next.kind === "add";
    return yesNo(`Last end is ${last}. Is ${name} taken?`, taken,
      taken ? `${name} starts at ${start}, at or after last end ${last}, so it shares no time with what is taken.`
        : `${name} starts at ${start}, before last end ${last}, so it overlaps the last interval taken.`);
  });
}
