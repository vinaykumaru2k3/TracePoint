/** Inline text. May contain `code`, **bold**, ~~struck wrong form~~, [[target]] or [[target|label]]. */
export type Inline = string;

export interface Guide {
  /** Curriculum section id. */
  section: string;
  tagline: Inline;
  /** 1-3 paragraphs. */
  core: Inline[];
  analogy: Inline;
  prereqs: Inline[];
  terms: [term: string, meaning: Inline][];
  cheat: { head: string[]; rows: Inline[][] };
  patterns: [signal: Inline, move: Inline][];
  tips: Inline[];
  cases: { title: string; setting: Inline; idea: Inline; why: Inline }[];
  /** Lesson id -> one-line hook. */
  hooks: Record<string, Inline>;
}

/** A pitfall turned into a question: `wrong` must be struck in one of the lesson's pitfalls. */
export interface TheoryBug { ask: Inline; right: Inline; wrong: Inline }

export interface LessonTheory {
  definition: Inline;
  analogy: Inline;
  steps: Inline[];
  /** For each step, the 1-based trace step of the default run that shows it. Same length as `steps`. */
  shots: number[];
  /** Cost rows. The optional `wrong` lists costs that are clearly wrong for this row, used as lesson-check distractors
   *  when the cost is not on the growth ladder. */
  ops?: [op: Inline, cost: Inline, note: Inline, wrong?: Inline[]][];
  useWhen: Inline[];
  avoidWhen: Inline[];
  /** False when useWhen/avoidWhen compare options inside the lesson rather than say when the lesson itself fits,
   *  so "Is <lesson> a good fit here?" would not read sensibly. The lesson check then asks no fit question. */
  fit?: false;
  example: Inline[];
  pitfalls: Inline[];
  /** Optional spot-the-bug question for the lesson check. */
  bug?: TheoryBug;
}
