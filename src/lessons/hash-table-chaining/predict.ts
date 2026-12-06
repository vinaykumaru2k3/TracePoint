import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { homeAsk, keyOf } from "../hashkit";
import type { ChainState } from "./generate";

/** Before an op hashes its key: which bucket does it start at? */
export function predictChaining(steps: Step<ChainState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.op === cur.op || next.state.bucket === null) return null;
    const key = keyOf(next.op);
    if (key === null || !next.op) return null;
    return homeAsk(next.op, key, next.state.chains.length, next.state.bucket, "bucket");
  });
}
