import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced } from "../askkit";
import { neighboursOf } from "../graphkit";
import type { DfsState } from "./generate";

const visit = (x: string) => `Visit ${x}`;
const backTo = (x: string) => `Back up to ${x}`;

/** Before the search moves: does it go deeper (and into which node), or back up? */
export function predictDfs(steps: Step<DfsState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    // A finish step still draws the finished node on top; the search is already back in its caller.
    const stack = cur.kind === "remove" ? cur.state.stack.slice(0, -1) : cur.state.stack, top = stack[stack.length - 1];
    if (top === undefined) return null;
    const caller = stack[stack.length - 2];
    const seen = new Set(cur.state.order);
    const near = neighboursOf(cur.state, top);
    // Likeliest mix-ups: a neighbour already seen, an unvisited node off the current path, or backing up too far.
    const unvisited = [...stack].reverse().flatMap((x) => neighboursOf(cur.state, x)).filter((x) => !seen.has(x));
    const wrongBack = [caller, stack[0]].filter((x): x is string => x !== undefined && x !== top).map(backTo);
    let truth: string, why: string;
    if (next.kind === "add" && next.state.order.length === cur.state.order.length + 1) {
      const to = next.state.order[next.state.order.length - 1];
      truth = visit(to);
      why = `${to} is the next unvisited neighbour in ${top}'s list, so dfs(${to}) is called at once.`;
    } else if (next.kind === "remove" && next.state.stack.length >= 2) {
      const back = next.state.stack[next.state.stack.length - 2];
      truth = backTo(back);
      why = `Every neighbour of ${top} has been seen, so dfs(${top}) returns to ${back}.`;
    } else return null;
    return pickSorted(`The search is at ${top}. What happens next?`, truth,
      [...unvisited.map(visit), ...wrongBack, ...near.filter((x) => seen.has(x)).map(visit)], why);
  });
}
