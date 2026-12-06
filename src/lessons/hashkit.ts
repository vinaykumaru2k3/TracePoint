import type { Ask } from "../engine/types";
import { pickValue } from "./askkit";

/**
 * "Which bucket does key go to?" for a table of `m` places. The other options are the usual slips:
 * the quotient instead of the remainder, the last digit, and the remainder for one place more or fewer.
 */
export function homeAsk(op: string, key: number, m: number, home: number, place: "bucket" | "slot"): Ask | null {
  return pickValue(`Next: ${op}. Which ${place} does ${key} start at?`, home,
    [Math.floor(key / m), key % 10, key % (m + 1), key % (m - 1)],
    `${key} % ${m} = ${home}, so ${key} starts at ${place} ${home}.`);
}

/** The key of an op like "add(12)", or null. */
export const keyOf = (op: string | null): number | null => {
  const m = op?.match(/^\w+\((-?\d+)\)$/);
  return m ? Number(m[1]) : null;
};
