import { makeAsk } from "../../engine/ask";
import type { Ask, Step } from "../../engine/types";
import { spaced } from "../askkit";
import type { SllState } from "./generate";

const ADD = ["head", "tail", "the new node's next", "the old tail's next"];
const DELETE = ["head", "tail", "the found node's next", "the previous node's next"];

/** The one pointer this move writes, by its role, or null when none or several change. */
function written(cur: SllState, next: SllState, adding: boolean): string | null {
  const changed = next.nodes.filter((n) => { const was = cur.nodes.find((c) => c.id === n.id); return was && was.next !== n.next; });
  const head = cur.head !== next.head, tail = cur.tail !== next.tail;
  if (changed.length === 1 && !head) {
    const id = changed[0].id;
    if (adding && !tail) return cur.nodes.find((c) => c.id === id)?.lift ? ADD[2] : id === cur.tail ? ADD[3] : null;
    // An unlink rewires the node before the found one; deleting the tail moves tail in the same step.
    return !adding && id === cur.prev ? DELETE[3] : null;
  }
  if (changed.length) return null;
  if (adding) return head !== tail ? (head ? ADD[0] : ADD[1]) : null;
  return head ? DELETE[0] : null;
}

/** During addFirst, addLast and delete: which pointer is written next? */
export function predictSll(steps: Step<SllState>[], i: number): Ask | null {
  return spaced(steps, i, 3, (cur, next) => {
    if (next.op !== cur.op || !next.op) return null;
    const adding = next.op.startsWith("add");
    if (!adding && next.kind !== "remove") return null;
    const truth = written(cur.state, next.state, adding);
    if (!truth) return null;
    const why = truth === "head" ? (adding ? "The new node becomes the first node, so head moves to it." : "The found node is the first node, so head moves past it.")
      : truth === "tail" ? "The new node is the last node now, so tail moves to it."
        : truth === ADD[2] ? "The new node points at the old head first, so the list is never cut."
          : truth === ADD[3] ? "The old tail's next points at the new node, which hangs it on the end."
            : "The node before it now points past it, which unlinks it.";
    return makeAsk(`${next.op}: which pointer is written next?`, adding ? ADD : DELETE, truth, why);
  });
}
