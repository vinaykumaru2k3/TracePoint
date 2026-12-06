import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { BinaryState } from "./generate";

const HALVES = ["Left half", "Right half"];

/** Before a probe that misses: which half of the range is kept? */
export function predictBinary(steps: Step<BinaryState>[], i: number): Ask | null {
  return spaced(steps, i, 1, (_cur, next) => {
    const { nums, mid, target, moved } = next.state;
    if (next.kind !== "check" || mid === null || moved === null) return null;
    const v = nums[mid];
    const right = moved === "lo";
    return makeAsk(`Next, mid = ${mid} and a[${mid}] = ${v}. The target is ${target}. Which half is kept?`, HALVES,
      right ? "Right half" : "Left half",
      right ? `${v} < ${target}, so the target can only be to the right of mid.` : `${v} > ${target}, so the target can only be to the left of mid.`);
  });
}
