import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import type { QueensState } from "./generate";

/** Before a square is tried: is it safe from every queen already placed? */
export function predictQueens(steps: Step<QueensState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (_cur, next) => {
    const { row, col, attacker } = next.state;
    if ((next.kind !== "check" && next.kind !== "add") || col === null) return null;
    const safe = next.kind === "add";
    if (!safe && !attacker) return null;
    return yesNo(`Next, a queen is tried at ${row},${col}. Is that square safe?`, safe,
      safe || !attacker ? "No queen above shares its column or a diagonal." : `The queen at ${attacker[0]},${attacker[1]} attacks it.`);
  });
}
