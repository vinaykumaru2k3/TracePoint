import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { homeAsk, keyOf } from "../hashkit";
import type { OaState } from "./generate";

/** Before an op hashes its key: which slot does the probe start at? */
export function predictOpenAddressing(steps: Step<OaState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.op === cur.op || next.state.home === null) return null;
    const key = keyOf(next.op);
    if (key === null || !next.op) return null;
    return homeAsk(next.op, key, next.state.slots.length, next.state.home, "slot");
  });
}
