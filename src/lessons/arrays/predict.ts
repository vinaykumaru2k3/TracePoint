import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced } from "../askkit";
import type { ArrayState } from "./generate";

/** Before a shift: which value moves next? Insert shifts from the back, remove from the gap forward. */
export function predictArrays(steps: Step<ArrayState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind !== "move" || next.state.mode !== "shift") return null;
    const op = steps.slice(i + 1).find((s) => s.kind !== "move")?.op;
    if (!op) return null;
    const v = next.state.data[next.state.at];
    if (v === null || v === undefined) return null;
    const live = cur.state.data.slice(0, cur.state.size).filter((x): x is number => x !== null);
    const insert = op.startsWith("insert");
    return pickValue(`${op} ${insert ? "makes room" : "closes the gap"} by shifting. Which value moves next?`, v, live,
      insert ? `Insert shifts from the back first, so nothing is overwritten. ${v} moves right to slot ${next.state.at}.`
        : `Remove shifts from the gap forward. ${v} moves left to slot ${next.state.at}.`);
  });
}
