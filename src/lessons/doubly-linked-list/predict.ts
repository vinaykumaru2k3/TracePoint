import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { DllState } from "./generate";

const ADD = ["the new node's next", "the new node's prev", "the old head's prev", "the old tail's next"];
const REMOVE = ["head", "tail", "the new head's prev", "the new tail's next"];

/** The one link or end this move writes, by its role, or null. */
function written(cur: DllState, next: DllState, adding: boolean): string | null {
  const head = cur.head !== next.head, tail = cur.tail !== next.tail;
  if (next.active.length === 0) return adding || head === tail ? null : head ? REMOVE[0] : REMOVE[1];
  if (next.active.length !== 1 || head || tail) return null;
  const [id, field] = next.active[0].split(":");
  const n = Number(id);
  if (adding) {
    if (cur.nodes.find((c) => c.id === n)?.lift) return field === "next" ? ADD[0] : ADD[1];
    if (field === "prev" && n === cur.head) return ADD[2];
    return field === "next" && n === cur.tail ? ADD[3] : null;
  }
  if (field === "prev" && n === next.head) return REMOVE[2];
  return field === "next" && n === next.tail ? REMOVE[3] : null;
}

const WHY: Record<string, string> = {
  [ADD[0]]: "The new node points forward at the old head before anything else changes.",
  [ADD[1]]: "The new node points back at the old tail before anything else changes.",
  [ADD[2]]: "The old head points back at the new node, so both directions agree.",
  [ADD[3]]: "The old tail points forward at the new node, so both directions agree.",
  [REMOVE[0]]: "head moves forward first, so the list starts past the old first node.",
  [REMOVE[1]]: "tail moves back first, so the list ends before the old last node.",
  [REMOVE[2]]: "The new head's prev is cut, so nothing points back at the removed node.",
  [REMOVE[3]]: "The new tail's next is cut, so nothing points on to the removed node."
};

/** During adds and removes at either end: which link or end pointer is written next? */
export function predictDll(steps: Step<DllState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.op !== cur.op || !next.op) return null;
    const adding = next.op.startsWith("add");
    const truth = written(cur.state, next.state, adding);
    if (!truth) return null;
    return makeAsk(`${next.op}: which ${adding ? "link" : "pointer"} is written next?`, adding ? ADD : REMOVE, truth, WHY[truth]);
  });
}
