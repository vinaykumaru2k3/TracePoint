import type { Ask, Step } from "../../engine/types";
import { makeAsk } from "../../engine/ask";
import { spaced, yesNo } from "../askkit";
import { rootIn } from "../graphkit";
import type { UfState } from "./generate";

const JOINED = "Nothing: already joined";

/** After the finds of a union or connected: are the two nodes already in one group, and if not, which root moves? */
export function predictUf(steps: Step<UfState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    const m = /^(union|connected)\((\w),(\w)\)$/.exec(next.op ?? "");
    if (!m || next.ret === undefined) return null;
    const [, kind, a, b] = m;
    const ra = rootIn(cur.state.parent, a), rb = rootIn(cur.state.parent, b);
    if (kind === "connected") {
      const same = rootIn(next.state.parent, a) === rootIn(next.state.parent, b);
      return yesNo(`The finds for ${a} and ${b} are done. Are ${a} and ${b} connected?`, same,
        same ? `Both finds end at ${ra}, the same root, so they share a group.` : `${a}'s root is ${ra} and ${b}'s is ${rb}. Different roots mean different groups.`);
    }
    const moved = Object.keys(next.state.parent).find((x) => next.state.parent[x] !== cur.state.parent[x]);
    const hang = (x: string, y: string) => `Hang ${x} under ${y}`;
    const truth = moved === undefined ? JOINED : hang(moved, next.state.parent[moved]);
    const links = ra === rb ? [`Hang ${a}'s root under ${b}'s`, `Hang ${b}'s root under ${a}'s`] : [hang(ra, rb), hang(rb, ra)];
    const options = [...links.sort((x, y) => x.localeCompare(y)), JOINED];
    const sa = cur.state.size[ra], sb = cur.state.size[rb];
    const nodes = (n: number) => `${n} node${n === 1 ? "" : "s"}`;
    const why = moved === undefined ? `Both finds end at ${ra}, so ${a} and ${b} already share a group.`
      : sa === sb ? `Both groups have ${nodes(sa)}. On a tie, ${rb} goes under ${ra}.`
        : `${moved}'s group has ${nodes(cur.state.size[moved])}, fewer than ${next.state.parent[moved]}'s ${cur.state.size[next.state.parent[moved]]}, so the smaller root moves.`;
    return makeAsk(`The finds for ${a} and ${b} are done. What does union(${a}, ${b}) do?`, options, truth, why);
  });
}
