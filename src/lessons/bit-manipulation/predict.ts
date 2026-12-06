import type { Ask, Step } from "../../engine/types";
import { pickValue, spaced, yesNo } from "../askkit";
import type { BitState } from "./generate";

const RULE: Record<string, string> = {
  "&": "AND keeps a bit only where both numbers have a 1",
  "|": "OR keeps a bit where either number has a 1",
  "^": "XOR keeps a bit where the two numbers differ"
};

/** Before each operation: what is the result? */
export function predictBits(steps: Step<BitState>[], i: number): Ask | null {
  return spaced(steps, i, 2, (_cur, next) => {
    const op = next.op ?? "";
    const res = next.state.res;
    if (res === null) return null;
    const bin = /^(\d+) (&|\||\^|<<|>>) (\d+)$/.exec(op);
    if (bin) {
      const a = Number(bin[1]), sym = bin[2], b = Number(bin[3]), r = Number(res);
      if (sym === "<<" || sym === ">>") {
        const places = `${b} place${b === 1 ? "" : "s"}`;
        return pickValue(`What is ${a} ${sym} ${b}, kept to 8 bits?`, r,
          sym === "<<" ? [a << b, a >> b, a, (a << b) + 1] : [(a << b) & 0xff, a, a - b, (a >> b) + 1],
          sym === "<<" ? `Every bit moves ${places} left, and bits past bit 7 are dropped.` : `Every bit moves ${places} right, and bits past bit 0 are dropped.`);
      }
      return pickValue(`What is ${a} ${sym} ${b}?`, r, [a & b, a | b, a ^ b, a, b], `${RULE[sym]}, so the result is ${r}.`);
    }
    const pow = /^pow2 (\d+)$/.exec(op);
    if (pow) {
      const a = Number(pow[1]), yes = res === "true";
      return yesNo(`Is ${a} a power of two?`, yes,
        a === 0 ? "0 has no set bit, so it is not a power of two." : yes ? `${a} has one set bit, so ${a} & ${a - 1} is 0.` : `${a} has more than one set bit, so ${a} & ${a - 1} is not 0.`);
    }
    if (next.kind === "remove" && next.state.kind === "grid") {
      const n = Number(next.state.rowHead[0]), r = next.state.value;
      if (!Number.isFinite(n) || r === null) return null;
      return pickValue(`The loop clears one bit of ${n}. What is ${n} & ${n - 1}?`, r, [n - 1, n >> 1, n, 0],
        `n & (n - 1) clears the lowest set bit of ${n}, leaving ${r}.`);
    }
    return null;
  });
}
