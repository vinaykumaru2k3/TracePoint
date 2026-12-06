import type { Ask, Step } from "../../engine/types";
import { spaced, yesNo } from "../askkit";
import { stripAt, trieFind, type TreeState } from "../treekit";
import type { TrieState } from "./generate";

const nodeName = (pre: string) => (pre ? `the node for "${pre}"` : "the root");

/**
 * Before a letter is read: does the node so far already have a child for it?
 * The truth comes from the next step: insert adds no node, or a walk does not miss.
 */
export function childAsk(cur: TreeState, next: Step<TreeState>, op: string, verb: string, word: string): Ask | null {
  const k = stripAt(next.state, "c");
  if (k === undefined || k >= word.length) return null;
  const pre = word.slice(0, k), ch = word[k];
  if (!trieFind(cur, pre)) return null;
  const has = op === "insert" ? next.state.nodes.length === cur.nodes.length : next.kind !== "empty";
  const where = nodeName(pre);
  return yesNo(`${verb} reads "${ch}". Does ${where} already have a child "${ch}"?`, has,
    has ? `It has one, so the walk follows it without making a node.`
      : op === "insert" ? `It has none, so insert makes a new node for "${ch}".` : `It has none, so no stored word starts with "${pre}${ch}".`);
}

/** Letter by letter: is the child there? At the end of a search: is the word stored? */
export function predictTrie(steps: Step<TrieState>[], i: number): Ask | null {
  return spaced(steps, i, 4, (cur, next) => {
    const m = next.op?.match(/^(insert|search|startsWith)\("([a-z]+)"\)$/);
    if (!m) return null;
    const [, op, w] = m;
    if (op === "search" && next.ret !== undefined && next.kind !== "empty") {
      const end = trieFind(next.state, w);
      if (!end) return null;
      const yes = next.ret === "true";
      return yesNo(`The walk spelled every letter of "${w}". Does search return true?`, yes,
        yes ? `The node for "${w}" carries the end flag, so "${w}" was stored.` : `The node for "${w}" has no end flag, so "${w}" only starts longer words.`);
    }
    return childAsk(cur.state, next, op, m[0], w);
  });
}
