import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced, yesNo } from "../askkit";
import type { StringState } from "./generate";

/** Before each append: which character goes on next? Before the last check: is it a palindrome? */
export function predictStrings(steps: Step<StringState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const { s, out } = next.state;
    const word = s.join("");
    if (next.kind === "check" && next.state.same !== null) {
      const rev = out.join("");
      return yesNo(`The reverse of "${word}" is "${rev}". Is "${word}" a palindrome?`, next.state.same,
        next.state.same ? `"${rev}" matches "${word}" letter for letter.` : `"${rev}" and "${word}" differ, so it is not a palindrome.`);
    }
    if (next.kind !== "add" || out.length !== cur.state.out.length + 1) return null;
    const m = out.length, n = s.length, c = out[m - 1];
    // Likely slips: reading from the front, reading the same letter again, or skipping one.
    const pool = [s[m - 1], s[n - m + 1], s[n - m - 1]].filter((x): x is string => x !== undefined);
    return pickSorted(`Append number ${m} of ${n}: which character goes on the builder next?`, c, pool,
      `The builder reads s from the back, so append ${m} takes s[${n - m}], '${c}'.`);
  });
}
