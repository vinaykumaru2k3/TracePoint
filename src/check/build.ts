import { makeAsk, OPTION_MAX } from "../engine/ask";
import type { AnyLesson } from "../engine/types";
import { leadSplit, linkLabel, parseInline, struckSpans } from "../theory/inline";
import type { Inline } from "../theory/types";

export type CheckKind = "cost" | "bug" | "fit" | "recall";
export interface CheckQ { kind: CheckKind; q: string; options: string[]; answer: number; why: string }

/** Growth classes, cheapest first. Distractors for a cost on this ladder are its neighbours. */
export const LADDER: readonly string[] = ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(n³)", "O(2ⁿ)", "O(n!)"];

const GOOD = "A good fit";
const POOR = "A poor fit";

/** FNV-1a, 32-bit, over UTF-16 code units. */
function seed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The text with every link replaced by the words it shows; other markup kept. */
function unlink(text: Inline): Inline {
  return parseInline(text)
    .map((k) => (k.t === "link" ? linkLabel(k) : k.t === "code" ? `\`${k.v}\`` : k.t === "bold" ? `**${k.v}**` : k.t === "strike" ? `~~${k.v}~~` : k.v))
    .join("");
}

type Q = Omit<CheckQ, "kind">;

/** Turns the options by a seeded amount so the truth does not always sit first. */
function rotate(lesson: AnyLesson, kind: CheckKind, slot: number, a: Q): Q {
  const n = a.options.length;
  const k = seed(lesson.id + kind + slot) % n;
  return { ...a, options: [...a.options.slice(k), ...a.options.slice(0, k)], answer: (a.answer - k + n) % n };
}

type Row = [op: Inline, cost: string, note: Inline, wrong: Inline[] | undefined];

const COST = /O\((?:[^()]|\([^()]*\))*\)/g;
const spell = (t: string) => t.replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\^n/g, "ⁿ");
const squeeze = (t: string) => t.replace(/[`\s]/g, "");

/** The leading O(…) term of a cost, spelled one way: no backticks or spaces, ^2 ^3 ^n as superscripts.
 *  Empty when the text is not a cost (such as "none" or "yes"). Two costs with one head say the same thing. */
export function costHead(cost: string): string {
  const m = new RegExp(`^${COST.source}`).exec(squeeze(cost));
  return m ? spell(m[0]) : "";
}

/** Every O(…) term a text names, spelled as costHead spells them. */
export function costHeads(text: string): string[] {
  return (squeeze(text).match(COST) ?? []).map(spell);
}

/** Cost rows: theory.ops, else lesson.costs. Rows whose cost is not an O(…) cost are left out. */
function costRows(lesson: AnyLesson): Row[] {
  const ops = lesson.theory.ops ?? [];
  const rows: Row[] = ops.length
    ? ops.map(([op, cost, note, wrong]) => [op, cost.trim(), note, wrong])
    : lesson.costs.map(([label, cost]) => [label, cost.trim(), "", undefined]);
  return rows.filter((r) => costHead(r[1]));
}

/** Nearest ladder rungs: one below, one above, the next above, then further out. */
function ladderNear(rung: number): string[] {
  const order = [rung - 1, rung + 1, rung + 2, rung - 2, rung + 3, rung - 3];
  return order.filter((r) => r >= 0 && r < LADDER.length).map((r) => LADDER[r]);
}

/** Up to 3 distractors: ladder neighbours for a ladder cost, else only the row's authored wrong costs.
 *  A cost the row's own cost or note names is never offered, since the row calls it right somewhere. */
function costQ(lesson: AnyLesson, row: Row): Q | null {
  const [op, cost, note, authored] = row;
  const rung = LADDER.indexOf(cost);
  const named = new Set(costHeads(`${cost} ${note}`));
  const pool = rung >= 0 ? ladderNear(rung) : (authored ?? []).map((w) => w.trim());
  const wrong = pool.filter((w) => costHead(w) && !named.has(costHead(w))).slice(0, 3);
  if (!wrong.length) return null;
  return makeAsk(`${lesson.title}, ${op}: what does it cost?`, [cost, ...wrong], cost, note || `${op} costs ${cost}.`);
}

/** Up to 2 cost questions; the second only for a row whose cost has a different leading term. */
function costQs(lesson: AnyLesson): Q[] {
  const built = costRows(lesson).map((r) => ({ head: costHead(r[1]), q: costQ(lesson, r) })).filter((x) => x.q);
  if (!built.length) return [];
  const [first, ...rest] = built;
  const second = rest.find((x) => x.head !== first.head);
  return [first, second].filter((x) => x).map((x) => x!.q!);
}

function bugQ(lesson: AnyLesson): Q | null {
  const bug = lesson.theory.bug;
  if (!bug) return null;
  const pitfall = lesson.theory.pitfalls.find((p) => struckSpans(p).includes(bug.wrong));
  if (!pitfall) return null;
  const others = struckSpans(pitfall).filter((s) => s !== bug.wrong && s !== bug.right);
  return makeAsk(bug.ask, [bug.right, bug.wrong, ...others].slice(0, 4), bug.right, pitfall);
}

function fitQ(lesson: AnyLesson): Q | null {
  const t = lesson.theory;
  if (t.fit === false) return null;
  const pool: [Inline, string][] = [...t.useWhen.map((s): [Inline, string] => [s, GOOD]), ...t.avoidWhen.map((s): [Inline, string] => [s, POOR])];
  if (!pool.length) return null;
  const [item, truth] = pool[seed(lesson.id + "fit") % pool.length];
  return makeAsk(`Is ${lesson.title} a good fit here? ${unlink(leadSplit(item)[0])}`, [GOOD, POOR], truth, item);
}

function recallQ(lesson: AnyLesson): Q | null {
  const r = lesson.parse(lesson.defaultText);
  if (!r.ok) return null;
  const steps = lesson.generate(r.input);
  const seen = new Set<number>();
  const fired: [label: string, at: number][] = [];
  for (const [label, fn] of lesson.learn) {
    if (label.length > OPTION_MAX) continue;
    const at = steps.findIndex((s) => fn(s));
    if (at < 0 || seen.has(at)) continue;
    seen.add(at);
    fired.push([label, at]);
  }
  if (fired.length < 2) return null;
  fired.sort((x, y) => x[1] - y[1]);
  const picked = fired.length === 2 ? fired : [fired[0], fired[Math.floor((fired.length - 1) / 2)], fired[fired.length - 1]];
  const [[a, ia], [b, ib]] = picked;
  return makeAsk("In the default run, which happens first?", picked.map((p) => p[0]), a,
    `Step ${ia + 1} is the first time ${a}. Step ${ib + 1} is the first time ${b}.`);
}

/** The lesson check, built only from lesson data: cost, bug, fit, cost, recall, each slot skipped when it has no question. */
export function buildCheck(lesson: AnyLesson): CheckQ[] {
  const [cost1, cost2] = costQs(lesson);
  const slots: [CheckKind, Q | null | undefined][] = [
    ["cost", cost1], ["bug", bugQ(lesson)], ["fit", fitQ(lesson)], ["cost", cost2], ["recall", recallQ(lesson)],
  ];
  const out: CheckQ[] = [];
  slots.forEach(([kind, q], slot) => {
    if (!q) return;
    out.push({ kind, ...(kind === "fit" ? q : rotate(lesson, kind, slot, q)) });
  });
  return out;
}
