import { makeAsk, OPTION_MAX } from "../engine/ask";
import type { AnyLesson } from "../engine/types";
import { leadSplit, linkLabel, parseInline } from "../theory/inline";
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

/** Raw bodies of the ~~struck~~ spans in `text`, markup inside them kept. */
export function struckSpans(text: Inline): string[] {
  return parseInline(text).flatMap((k) => (k.t === "strike" ? [k.v] : []));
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

type Row = [op: Inline, cost: string, note: Inline];

/** The leading O(…) term of a cost, spelled one way: no backticks or spaces, ^2 ^3 ^n as superscripts.
 *  Empty when the text is not a cost (such as "none" or "yes"). Two costs with one head say the same thing. */
export function costHead(cost: string): string {
  const m = /^O\((?:[^()]|\([^()]*\))*\)/.exec(cost.replace(/[`\s]/g, ""));
  return m ? m[0].replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\^n/g, "ⁿ") : "";
}

/** Cost rows: theory.ops, else lesson.costs. Rows whose cost is not an O(…) cost are left out. */
function costRows(lesson: AnyLesson): Row[] {
  const ops = lesson.theory.ops ?? [];
  const rows: Row[] = ops.length
    ? ops.map(([op, cost, note]) => [op, cost.trim(), note])
    : lesson.costs.map(([label, cost]) => [label, cost.trim(), ""]);
  return rows.filter((r) => costHead(r[1]));
}

/** Nearest ladder neighbours: one below, one above, the next above, then further out. */
function ladderDistractors(rung: number): string[] {
  const order = [rung - 1, rung + 1, rung + 2, rung - 2, rung + 3, rung - 3];
  return order.filter((r) => r >= 0 && r < LADDER.length).slice(0, 3).map((r) => LADDER[r]);
}

/** Other costs of the lesson (theory.ops and costs), one per leading term, none saying the same as `cost`. */
function poolDistractors(lesson: AnyLesson, cost: string): string[] {
  const heads = new Set([costHead(cost)]);
  const out: string[] = [];
  for (const c of [...(lesson.theory.ops ?? []).map((r) => r[1]), ...lesson.costs.map((r) => r[1])]) {
    const h = costHead(c);
    if (!h || heads.has(h)) continue;
    heads.add(h);
    out.push(c.trim());
  }
  return out.slice(0, 3);
}

function costQ(lesson: AnyLesson, row: Row): Q | null {
  const [op, cost, note] = row;
  const rung = LADDER.indexOf(cost);
  const wrong = rung >= 0 ? ladderDistractors(rung) : poolDistractors(lesson, cost);
  if (!wrong.length) return null;
  return makeAsk(`${lesson.title}, ${op}: what does it cost?`, [cost, ...wrong], cost, note || `${op} costs ${cost}.`);
}

/** Up to 2 cost questions, preferring a second row whose cost differs from the first. */
function costQs(lesson: AnyLesson): Q[] {
  const built = costRows(lesson).map((r) => ({ cost: r[1], q: costQ(lesson, r) })).filter((x) => x.q);
  if (!built.length) return [];
  const [first, ...rest] = built;
  const second = rest.find((x) => x.cost !== first.cost) ?? rest[0];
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
