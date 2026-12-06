import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced, yesNo } from "../askkit";
import type { CoinState } from "./generate";

const show = (x: number | undefined) => (x === undefined || x === Infinity ? "∞" : String(x));

/** Before a coin is tried: does dp[a] drop? Before a traceback step: which coin was used? */
export function predictCoinChange(steps: Step<CoinState>[], i: number): Ask | null {
  const coins = steps[0].state.strip?.cells.map((c) => Number(c.v)) ?? [];
  return spaced(steps, i, 3, (cur, next) => {
    const { a, coin } = next.state;
    if ((next.kind === "add" || next.kind === "check") && a !== null && coin !== null) {
      const rest = cur.state.dp[a - coin], have = cur.state.dp[a];
      if (rest === undefined || have === undefined) return null;
      const drops = next.kind === "add";
      return yesNo(`Next, coin ${coin} is tried for amount ${a}. Does dp[${a}] drop below ${show(have)}?`, drops,
        rest === Infinity ? `dp[${a - coin}] is ∞, so coin ${coin} gives no way to make ${a}.`
          : drops ? `dp[${a - coin}] + 1 = ${rest + 1}, fewer than ${show(have)}, so dp[${a}] becomes ${rest + 1}.`
            : `dp[${a - coin}] + 1 = ${rest + 1}, not fewer than ${show(have)}, so dp[${a}] stays.`);
    }
    if (next.kind !== "found" || next.state.picked.length !== cur.state.picked.length + 1 || a === null) return null;
    const used = next.state.picked[next.state.picked.length - 1];
    return pickValue(`Walking back from ${a}, which coin was used there?`, used, coins,
      `dp[${a - used}] + 1 = dp[${a}], so coin ${used} was used.`);
  });
}
