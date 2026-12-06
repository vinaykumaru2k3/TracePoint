import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import { cellAsk } from "../dpkit";
import type { FibState } from "./generate";

const BASE = "It is a base case";
const HIT = "It reads the memo";
const calls = (k: number) => `It calls fib(${k - 1})`;

/** After a call: base case, memo hit or a deeper call? Before a store: what goes in memo[k]? */
export function predictFibonacci(steps: Step<FibState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (cur.state.op?.startsWith("call ")) {
      const k = cur.state.stack[cur.state.stack.length - 1];
      if (k === undefined) return null;
      const options = k >= 1 ? [BASE, HIT, calls(k)] : [BASE, HIT];
      if (next.kind === "check") return makeAsk(`fib(${k}) was called. What happens next?`, options, BASE, `${k} is below 2, so fib(${k}) returns ${k} at once.`);
      if (next.kind === "found") return makeAsk(`fib(${k}) was called. What happens next?`, options, HIT, `memo[${k}] already holds ${next.state.memo[k]}, so it is read back.`);
      if (next.state.op === `call fib(${k - 1})`) return makeAsk(`fib(${k}) was called. What happens next?`, options, calls(k), `memo[${k}] is empty and ${k} is at least 2, so fib(${k}) calls fib(${k - 1}) first.`);
      return null;
    }
    if (next.kind !== "add" || !next.state.op?.startsWith("memo[")) return null;
    return cellAsk(cur, next, ({ c: k }) => {
      const a = cur.state.memo[k - 1], b = cur.state.memo[k - 2];
      if (a == null || b == null) return null;
      return { q: `Both children are back. What goes in memo[${k}]?`, pool: [a, b, 2 * a], why: `fib(${k - 1}) + fib(${k - 2}) = ${a} + ${b} = ${a + b}.` };
    });
  });
}
