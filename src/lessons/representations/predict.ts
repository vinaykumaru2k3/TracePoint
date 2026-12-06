import type { Ask, Step } from "../../engine/types";
import { pickSorted, spaced } from "../askkit";
import { flagged } from "../graphkit";
import type { RepState } from "./generate";

const list = (xs: string[]) => `[${xs.join(", ")}]`;

/** Before an edge is added: what is the far end's list after? While listing neighbours: which entry comes next? */
export function predictRepresentations(steps: Step<RepState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.kind === "add" && next.state.edges.length === cur.state.edges.length + 1) {
      const e = next.state.edges[next.state.edges.length - 1];
      const name = (id: number) => String(next.state.nodes.find((n) => n.id === id)?.v ?? "");
      const u = name(e.from), v = name(e.to);
      const before = cur.state.lists[v] ?? [];
      /* A node the list could wrongly gain: never v itself, never u, never one already there. */
      const w = next.state.nodes.map((n) => String(n.v)).find((y) => y !== u && y !== v && !before.includes(y));
      return pickSorted(`The edge ${u}-${v} is added. What is ${v}'s list after it?`, list(next.state.lists[v] ?? []),
        [list(before), list([u, ...before]), ...(w === undefined ? [] : [list([...before, w]), list([...before, u, w])])],
        `The edge goes both ways, so ${u} is appended to ${v}'s list too.`);
    }
    const hub = /^neighbours\((\w)\)$/.exec(next.op ?? "")?.[1];
    const x = flagged(next.state, "next");
    if (next.kind !== "check" || hub === undefined || x === undefined) return null;
    const entries = next.state.lists[hub] ?? [];
    const k = entries.indexOf(x);
    if (k < 0) return null;
    return pickSorted(`neighbours(${hub}) reads entry ${k} of ${hub}'s list. Which node is it?`, x,
      [...entries, ...next.state.nodes.map((n) => String(n.v)).filter((y) => y !== hub)],
      `${hub}'s list holds ${list(entries)}, and entry ${k} is ${x}.`);
  });
}
