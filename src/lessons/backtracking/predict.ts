import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { SubsetsState } from "./generate";

const MOVES = { take: "Take an item", skip: "Skip an item", record: "Record the path", undo: "Undo the last take" } as const;
const WHY = {
  take: "With items left to decide, the search tries taking the next one first.",
  skip: "After taking an item was tried and undone, the search tries leaving it out.",
  record: "Every item has been decided, so the path is one subset.",
  undo: "That branch is done, so the last item taken comes off the path."
} as const;

/** Between moves of the subsets search: take, skip, record or undo? */
export function predictSubsets(steps: Step<SubsetsState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    const c = next.state.choice;
    if (!c) return null;
    return makeAsk(`The path is [${cur.state.path.join(", ")}]. What does the search do next?`, Object.values(MOVES), MOVES[c], WHY[c]);
  });
}
