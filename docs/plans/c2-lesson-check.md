# C2 Lesson Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each lesson gains a third tab, `check`. It asks 3–5 short questions built from the lesson's own data, keeps the last score per lesson, and shows that score as a quiet mark.

**Architecture:**
- **Builder:** a pure `buildCheck(lesson)` in `src/check/build.ts` turns a lesson's data into questions:
  - cost questions from `theory.ops` (or `lesson.costs`);
  - one spot-the-bug question from a new authored `theory.bug` field;
  - one fit question from `useWhen`/`avoidWhen`;
  - one recall question from `learn` items run against the default input.
- **Storage:** a `useChecks` hook keeps the last completed score per lesson in localStorage. `App` owns it, the same way it owns `useProgress`.
- **UI:** a lazy `CheckView` renders on a new route, `/:lessonId/check`, so the builder and its UI load only when the tab opens. `CourseSidebar` shows a muted `3/5` on rows that have a score.

**Tech Stack:** React 18, Vite 5, strict TypeScript, Vitest + Testing Library, HashRouter.

**Spec:** `docs/specs/cycle2-brief.md`. Section 4 item 2, plus sections 2, 3, 5, 6 and 7 where they mention the lesson check.

## Rulings for review (the spec leaves these open)

1. **Bug questions are authored.** Only about 13 of the 34 lessons with a ~~struck~~ pitfall also hold the correct form in their text, so a generated pairing isn't possible. Each of the 34 lessons gets a short `bug` entry: a question, the right form and the wrong form. The wrong form must match a struck span in that lesson's pitfalls word for word, so the pitfall stays the source of truth. The other 15 lessons get no bug question.
2. **Recall asks for order:** "In the default run, which happens first?" The options are `learn` labels; the truth is the one that first fires earliest in the generator's own steps.
3. **Fit asks:** "Is {lesson} a good fit here?" The stem is the first sentence of a use/avoid item. The options are "A good fit" and "A poor fit".
4. **Retakes repeat the same questions.** Options are shuffled by a seed taken from the lesson id, never by `Math.random`. The truth therefore isn't always first, yet the same lesson always shows the same check.
5. **Explorer mark (spec §7, open question):** show it in the explorer as a muted `3/5` after the lesson name. The progress ring keeps meaning steps reached. The lesson head shows "Last check 3/5" on the check tab only.
6. **The check tab never counts toward progress**, like the theory tab.

## Global Constraints

- Tabs: `theory · trace · check`. Route `/:lessonId/check`.
- 3–5 questions per lesson. "Before start: question count and time (~2 min)". Then in progress, all answered, retake.
- Options: 2–4 per question, each at most 60 characters (`OPTION_MAX`). Every question, option and `why` string passes `checkText`.
- Truth rule: "answers come from the generator or the written content (costs, pitfalls, use/avoid, learn)". Nothing is hand-asserted that the trace or theory could contradict.
- Storage key `tracepoint-checks`, in localStorage, read and written inside try/catch. Value: `Record<lessonId, { right: number; total: number }>`, the last completed attempt.
- Calm tone: no timers, points, streaks or celebration. Scores are quiet counts like `3/5`. Every wrong answer explains itself in the lesson's own words (`why`).
- Explorer: "a quiet secondary mark". The progress ring keeps meaning steps reached.
- Layout: one question at a time in the reading column. Options are a vertical list of full-width buttons. Progress line reads `Question 2 of 5`. Pane-title bars and hairlines as on the theory page.
- Feedback is never colour alone. Right shows the `check` icon and the word "Right". Wrong shows the `warn` icon and the words "Not quite", then the right option and its `why`. The live region announces the result.
- Focus moves to the question when it appears, then to the result after an answer.
- Keys: 1–4 answer, Enter goes on.
- 44px targets on coarse pointers, 4.5:1 contrast, nothing under 11px, reduced motion respected.
- Lazy: builder and CheckView stay out of the entry bundle (`React.lazy`).
- Project rules (CLAUDE.md): JetBrains Mono only; no raw colours outside `tokens.css`; no `!important`; never commit `tsconfig.tsbuildinfo`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Lessons with no `theory.ops`** (sliding-window, two-pointers) must still get cost questions, from `lesson.costs`. Test in Task 1: `buildCheck` gives both lessons at least one `cost` question.
2. **Costs not on the ladder** (`O(V + E)`, `O(e log n)`) must never get made-up distractors a learner could argue with. Distractors come only from the ladder when the truth is on it; otherwise only from the lesson's other costs. Test in Task 1: for every lesson, every cost option is a ladder entry or a cost that appears in that lesson's own rows.
3. **Corrupt or old storage** (non-JSON, wrong shape, `right > total`, negative numbers) must load as empty and never crash the explorer. Test in Task 4.
4. **Leaving mid-check** (switching tab or lesson) must not save a partial score. Only finishing all questions writes one. Test in Task 5.
5. **Theory option text containing code** must render as code, not as literal backticks, and the 60-character limit is measured on the raw string. Test in Task 5: an option `` `a[size]` `` renders a `<code>` element.

---

### Task 1: Check builder

**Files:**
- Create: `src/check/build.ts`
- Create: `src/check/build.test.ts`
- Modify: `src/theory/types.ts` (add `bug?` to `LessonTheory`)
- Modify: `src/theory/check.ts` (validate `bug` inside `checkTheory`)

**Interfaces:**
- Produces:
  ```ts
  // src/theory/types.ts
  export interface TheoryBug { ask: Inline; right: Inline; wrong: Inline }
  // LessonTheory gains: bug?: TheoryBug;

  // src/check/build.ts
  export type CheckKind = "cost" | "bug" | "fit" | "recall";
  export interface CheckQ { kind: CheckKind; q: string; options: string[]; answer: number; why: string }
  export const LADDER: readonly string[]; // ["O(1)","O(log n)","O(n)","O(n log n)","O(n²)","O(n³)","O(2ⁿ)","O(n!)"]
  export function buildCheck(lesson: AnyLesson): CheckQ[];
  export function struckSpans(text: Inline): string[]; // raw bodies of ~~…~~ spans
  ```
- Consumes: `makeAsk` and `OPTION_MAX` from `src/engine/ask.ts`; `parseInline` from `src/theory/inline.tsx`; `AnyLesson` from `src/engine/types.ts`.

- [ ] **Step 1: Write the failing tests** in `src/check/build.test.ts`. Load every lesson the way `src/lessons/lessons.test.ts` does, then assert for each lesson:
  - `buildCheck(L).length` is between 3 and 5;
  - every question has 2–4 options, each `length <= 60`, no duplicates, and `0 <= answer < options.length`;
  - `checkText(x, where, links)` returns `[]` for every `q`, option and `why`, with `links` built the way `src/theory/theory.test.ts` builds it;
  - kinds appear in this order: `cost`, `bug` (if any), `fit`, `cost` (if any), `recall`. There are at most 2 cost questions, at most 1 of each other kind, and every lesson has a `cost`, a `fit` and a `recall`;
  - `buildCheck(L)` deep-equals a second call (deterministic);
  - every cost option is in `LADDER` or equals a cost string from that lesson's `theory.ops` or `costs`;
  - the cost answer equals the row's own cost;
  - fit: the answer is "A good fit" exactly when the stem came from `useWhen`;
  - recall: the answer's first firing step in `L.generate(L.parse(L.defaultText).input)` is earlier than every other option's first firing step.

  Plus these cross-lesson assertions:
  - across all lessons, `answer` is not 0 for every question (some truth sits in another slot);
  - sliding-window and two-pointers each have a `cost` question;
  - `struckSpans("a ~~\`x\`~~ b ~~y~~")` deep-equals `` ["`x`", "y"] ``.
- [ ] **Step 2: Run** `npx vitest run src/check/build.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `buildCheck`.** Each kind has a helper that returns `CheckQ | null` and skips its slot when null. Every question goes through `makeAsk`, then through a rotation. The rotation turns the options by `seed(lesson.id + kind + slot) % options.length` and moves `answer` to match. `seed` is FNV-1a 32-bit over the string's UTF-16 code units.
  - **cost:** rows = `theory.ops` mapped to `[op, cost, note]`; if there are none, `lesson.costs` mapped to `[label, cost, ""]`.
    - Prefer rows whose cost differs from the first chosen row's cost; take up to 2.
    - Stem: `` `{title}, {op}: what does it cost?` `` (`op` as written, backticks kept).
    - Distractors when the cost is on `LADDER`: the nearest ladder neighbours, up to 3 (one below, one above, then the next above).
    - When it isn't on `LADDER`: up to 3 other distinct costs from the same rows. Skip the row if there are none.
    - `why`: the row's note, or `` `{op} costs {cost}.` `` when the note is empty.
  - **bug:** when `theory.bug` is set: `q = bug.ask`, options = `right`, `wrong`, and any other struck spans from the same pitfall (up to 4 in total); truth = `right`; `why` = that pitfall item. Find the pitfall as the first one whose `struckSpans` includes `bug.wrong`.
  - **fit:** pool = `useWhen` items tagged good, plus `avoidWhen` items tagged poor.
    - Pick the item at `seed(id + "fit") % pool.length`.
    - Stem: `` `Is ${title} a good fit here? ${firstSentence}` ``, where `firstSentence` has links reduced to their labels.
    - Options: `["A good fit", "A poor fit"]`, in that fixed order with no rotation. `why` = the full item.
  - **recall:**
    - Run the default input.
    - For each `learn` label that fires and is at most 60 characters, record its first firing index; keep only labels with distinct indices.
    - Take the first, middle and last of those by index (2 when only 2 exist).
    - `q = "In the default run, which happens first?"`; truth = the earliest.
    - `why = "${a} first happens at step ${ia + 1}; ${b} at step ${ib + 1}."`, naming the truth and the next earliest option.
- [ ] **Step 4: Add the `bug` check to `checkTheory`.** When `t.bug` is set:
  - `checkText` each of `ask`, `right` and `wrong`;
  - error `${where}.bug: wrong form not struck in any pitfall` unless some pitfall's `struckSpans` includes `wrong`;
  - error `${where}.bug: right equals wrong` when the two are equal.

  In `src/theory/check.test.ts`, add one passing case and one failing case for each error.
- [ ] **Step 5: Run** `npx vitest run src/check src/theory`. Expected: PASS. Then run `npx tsc -b`; expected: no errors.
- [ ] **Step 6: Commit** `feat(check): build lesson checks from lesson data`.

### Task 2: Bug entries, part 1 (17 lessons)

**Files:**
- Modify: `src/lessons/<id>/theory.ts` for arrays, autocomplete, avl-rotations, bfs, binary-heap, binary-search, bit-manipulation, bst, bubble-sort, climbing-stairs, coin-change, counting-sort, deque, dfs, dijkstra, edit-distance, fibonacci.

**Interfaces:**
- Consumes: `TheoryBug`, `struckSpans` and `buildCheck` from Task 1.

- [ ] **Step 1: Write each lesson's `bug`.**
  - `wrong` is copied character for character from that lesson's struck span.
  - `right` is the correct form the pitfall describes, in the same style (code in backticks).
  - `ask` is one question of at most 25 words that a learner could not argue with, e.g. for arrays:
    ```ts
    bug: { ask: "An array holds `size` items. Which read gets the last one?", right: "`a[size - 1]`", wrong: "`a[size]`" }
    ```
  - When a pitfall has more than one struck span, the other spans become extra options; check each is really wrong.
- [ ] **Step 2: Run** `npx vitest run src/check src/theory`. Expected: PASS. Each of the 17 lessons now has a `bug` question in `buildCheck`.
- [ ] **Step 3: Commit** `content(check): bug questions for lessons arrays–fibonacci`.

### Task 3: Bug entries, part 2 (17 lessons) and coverage

**Files:**
- Modify: `src/lessons/<id>/theory.ts` for greedy-intervals, heap-sort, insertion-sort, knapsack, kruskal-and-prim, lcs, merge-sort, prefix-sums, representations, segment-tree, sliding-window, strings, topological-sort, tree-traversals, trie, two-pointers, union-find.
- Modify: `src/check/build.test.ts`

- [ ] **Step 1: Write the failing test.** For every lesson, `theory.bug` is set exactly when its pitfalls contain a struck span. Run it; expected: FAIL, listing the 17 lessons above.
- [ ] **Step 2: Write the 17 `bug` entries** by the rules in Task 2, Step 1.
- [ ] **Step 3: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 4: Commit** `content(check): bug questions for the remaining lessons`.

### Task 4: Score storage, route and tabs

**Files:**
- Create: `src/hooks/useChecks.ts`, `src/hooks/useChecks.test.ts`
- Modify: `src/app/App.tsx` (hook, route, props)
- Modify: `src/app/LessonPage.tsx` (`view` union, progress guard, explorer kind, placeholder body)
- Modify: `src/app/TheoryView.tsx` (`LessonTabs` third tab)
- Modify: `src/app/TheoryView.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export const CHECKS_KEY = "tracepoint-checks";
  export interface Score { right: number; total: number }
  export type Checks = Record<string, Score>;
  export function loadChecks(): Checks;
  export function useChecks(): [Checks, (id: string, s: Score) => void];
  // LessonPage / LessonTabs view: "theory" | "trace" | "check"
  // AppRoutes and LessonPage gain prop `checks: Checks` and `onScore(id: string, s: Score): void`
  ```

- [ ] **Step 1: Write the failing tests.**
  - `loadChecks` returns `{}` for: a missing key, `"not json"`, `[]`, `{"a":{"right":"3","total":5}}`, `{"a":{"right":6,"total":5}}`, `{"a":{"right":-1,"total":5}}`.
  - It drops bad entries but keeps good ones. Valid means integers with `0 <= right <= total` and `1 <= total <= 5`.
  - The `useChecks` save writes JSON under `tracepoint-checks`, and a throwing `setItem` doesn't throw. Use the `src/test/hookHarness` pattern from `usePredict.test.ts`.
  - `LessonTabs` with `view="check"` renders 3 links, the last to `/arrays/check`, with `aria-current="page"` on it.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Add `<Route path="/:lessonId/check" element={page("check")} />` before `/:lessonId/:step`.
  - The third tab uses Icon `check`, label `check`.
  - In LessonPage the check view:
    - never calls `onVisit`;
    - uses explorer kind `"read"`;
    - renders in the same column as the theory view;
    - has a body placeholder that Task 5 replaces.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc -b`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(check): score storage, check route and tab`.

### Task 5: CheckView

**Files:**
- Create: `src/app/CheckView.tsx`, `src/app/CheckView.test.tsx`
- Modify: `src/app/LessonPage.tsx` (render `React.lazy(() => import("./CheckView"))` inside `Suspense`)
- Modify: `src/app.css` (check styles; reuse `.opt` from Predict)

**Interfaces:**
- Consumes: `buildCheck` and `CheckQ` (Task 1); `Score` (Task 4); `Rich` (`src/theory/inline.tsx`); `Icon`.
- Produces: `export default function CheckView(props: { lesson: AnyLesson; last?: Score; onDone(s: Score): void; traceHref: string })`.

- [ ] **Step 1: Write the failing tests** (Testing Library):
  - **Start state:** shows `` `${n} questions · about 2 min` ``, a Start button, and, when `last` is set, `Last time 3/5` with the button reading "Retake".
  - **Start → question:**
    - shows `Question 1 of n`;
    - the stem gets focus;
    - options are buttons, and option text holding backticks renders a `<code>`.
  - **Answering:**
    - picking the truth shows "Right" with the check icon; a wrong pick shows "Not quite", marks the right option and shows `why`;
    - options are disabled after the pick;
    - the result gets focus;
    - the live region holds the result text;
    - key `1` picks option 1 and Enter goes on.
  - **Finishing:** after the last question the summary shows `` `${right}/${n}` ``, each question's result and `why`, Retake, and a link to the trace. `onDone` is called once with `{ right, total: n }`.
  - **Partial run:** unmounting midway does not call `onDone`.
- [ ] **Step 2: Run** `npx vitest run src/app/CheckView.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Build the questions with `useMemo(() => buildCheck(lesson), [lesson])`. Picks live in component state only.
  - Layout uses the pane-title bar and hairlines of the theory page. Question text and options render through `Rich`.
  - Bind keys only while a question or result is showing, and ignore them when focus is in an input.
  - On coarse pointers, options get `min-block-size: 44px`.
  - Do not use `scroll-behavior: smooth` without a reduced-motion guard.
- [ ] **Step 4: Run the tests**, `npx tsc -b` and `npx vite build`. Expected: PASS.
- [ ] **Step 5: Check the bundle.** Confirm in the build output that `CheckView` and `build` are in their own chunk, not in `index-*.js` (grep the entry chunk for `"In the default run"`: expected no match).
- [ ] **Step 6: Commit** `feat(check): the check tab UI`.

### Task 6: Explorer mark, docs and visual check

**Files:**
- Modify: `src/app/CourseSidebar.tsx` (`Props` gains `checks?: Checks`; row gets the mark)
- Modify: `src/app/App.tsx` / `LessonPage.tsx` (pass `checks` through)
- Modify: `src/app/sidebar.test.tsx`, `src/app.css`, `CLAUDE.md`, `docs/specs/cycle2-brief.md` (status line)

- [ ] **Step 1: Write the failing test.** A row with `checks={{ arrays: { right: 3, total: 5 } }}` shows `3/5` inside `<small className="check-tag">`, and the row's screen-reader text includes `, check 3 of 5`. A row without a score shows no mark, and the ring markup is unchanged.
- [ ] **Step 2: Implement.** `.check-tag` uses `--ink-3` (or the muted token used by `.soon-tag`) at 11px with tabular numerals and sits after the name. Add a short "Lesson check" section to CLAUDE.md with the key, the rulings above, and the rule that new lessons with a struck pitfall need a `bug` entry.
- [ ] **Step 3: Run** `npx vitest run`, `npx tsc -b` and `npx vite build`. Expected: all pass.
- [ ] **Step 4: Visual check** in the browser (config `tracepoint`):
  - At 1440 and 375 wide, light and dark: arrays and dijkstra check tabs, from start through one wrong answer to the summary.
  - Then confirm the explorer mark appears after finishing, and that no text is under 11px.
  - Reset the viewport afterwards.
- [ ] **Step 5: Commit** `feat(check): explorer score mark and docs`.
