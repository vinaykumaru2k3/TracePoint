# C1 Predict Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** At decision steps the trace pauses and asks the learner to predict the next step. They pick from 2–4 options that come from the generator's own next state. Answering, or choosing "Show me", reveals that step.

**Architecture:**
- **Engine:** a pure `Ask` type and a `makeAsk` builder.
- **Lessons:** an optional `predict(steps, i)` on each `Lesson` that returns the question for the move from step `i` to step `i+1`, or `null`. Helpers live in each scene kit, or in a small `askkit.ts` for the lessons that have no kit, so the templates load with the lesson chunk and never with the entry bundle.
- **App:** a `usePredict` hook holds the on, offered and answered state. A `Predict.tsx` module renders the question, the result line and the one-time offer in the explain pane. `LessonPage` hides future step names, the player holds at an open question, and the keyboard gains P, 1–4 and Enter.

**Tech Stack:** React 18, Vite 5, strict TypeScript, Vitest + Testing Library, HashRouter.

**Spec:** `docs/specs/cycle2-brief.md`. Section 4 item 1, plus sections 3, 5, 6 and 7 where they mention Predict.

## Global Constraints

- **Default and offer:** Predict is off by default. It is offered once, after step 3, on the learner's first trace visit.
  - Flags: `tracepoint-predict` (on/off) and `tracepoint-predict-offered`.
  - "Show tips again" (`resetTips`) also clears `tracepoint-predict-offered`.
  - Key P and a stage-control toggle switch it on and off.
- **Truth rule:** every answer comes from the lesson's own generator, i.e. from `steps[i+1]` and `steps[i]`. Nothing is hand-asserted that the trace could contradict.
- **Limits:**
  - 2–4 options per question, each at most 60 characters.
  - Every question, option and `why` string passes `checkText`.
  - At least 2 predictions in every lesson's default run, across all 49 lessons.
- **Hidden until answered:** while a question is open, Next's stop name and the scrubber's names and titles for unreached future steps stay hidden. Next reads "Show me".
- **Keys:** 1–4 answer, and Enter or Next (button or →) means "Show me".
  - Jumping past an open question leaves it unanswered; it is not counted as wrong.
  - Autoplay pauses at an open question.
- **Answers are kept:**
  - Each question can be answered once in a run.
  - Revisiting it shows it answered, with the pick and the right answer marked.
  - Answers last for the current run only, in memory. A new input or a reload clears them.
- **Feedback:**
  - Right: the `--done` check icon and the word "Right".
  - Wrong: a quiet `--wrong-chip` on the pick and the word "Not quite", then the right option and its `why`.
  - Never colour alone. The live region announces the result.
- **Tone:** calm. No points, streaks, timers, counters in the top bar, red failure states or celebration.
- **Accessibility:**
  - Options are `<button>`s with `aria-describedby` pointing at the question.
  - Focus moves to the question when it opens, and to the revealed step's heading after an answer.
  - 44px targets on coarse pointers. Text is at least 11px.
- **Design rules:**
  - JetBrains Mono only. No raw colours outside `src/design/tokens.css`. No `!important`.
  - On a phone (≤560px), the question sits above the step bar.
- **Process:**
  - One branch (`c1-predict-mode`) and one PR. Never merge without the user's word.
  - Commits end `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Never commit `tsconfig.tsbuildinfo`.
  - Verify with `npx tsc -b`, `npx vitest run` and `npx vite build`.

## Review Focus

1. **Tiny or degenerate custom inputs:** a 2-element sort, a 1-node graph, an empty DP row, or a target found at step 2. Expect no crash and no question whose answer is wrong. A lesson may ask nothing on such a run. Pinned in Task 2: a per-lesson test runs `predictAt` over every step of the shortest preset, and `predict.test.ts` runs each kit helper on a 2-element input.
2. **A question on the last move:** the next step is `recap` or the end. Expect no question, since there is nothing to predict. Pinned in Task 1: `makeAsk` refuses, and `predictAt` returns null when `i+1 >= steps.length - 1`.
3. **Duplicate option labels:** two distractors render the same, e.g. two cells that both hold 3. Expect them deduped, and the question dropped if fewer than 2 remain. Pinned in Task 1.
4. **The answer is always in the same slot:** e.g. option 1 every time. Expect options in a fixed natural order (numbers ascending, Yes before No, left before right), so the slot follows from the content and not from where the truth was inserted. Pinned in Task 1 (`makeAsk` orders numbers) and Task 2 (a test that each lesson's answers, across the default run and all presets, use more than one slot).
5. **Changing the input while a question is open:** `?in=` changes, or Run is pressed. Expect the answered map to reset and no stale question for the old run. Pinned in Task 3: the `usePredict` reset test.

---

### Task 1: Engine `Ask` type, `makeAsk` and `predictAt`

**Files:**
- Modify: `src/engine/types.ts` (add `Ask`; add `predict?` to `Lesson`)
- Create: `src/engine/ask.ts`
- Test: `src/engine/ask.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export interface Ask { q: string; options: string[]; answer: number; why: string }
  // in Lesson<I,S>:
  predict?: (steps: Step<S>[], i: number) => Ask | null;   // question for the move i → i+1
  // ask.ts
  export const OPTION_MAX = 60;
  export function makeAsk(q: string, options: (string | number)[], truth: string | number, why: string): Ask | null;
  export function predictAt<S>(lesson: Pick<Lesson<unknown, S>, "predict">, steps: Step<S>[], i: number): Ask | null;
  export function askCount<S>(lesson: Pick<Lesson<unknown, S>, "predict">, steps: Step<S>[]): number;
  ```
- `makeAsk` rules:
  - Stringify the options and drop duplicates, keeping the first.
  - If every option is a finite number, sort them ascending; otherwise keep the given order.
  - Return `null` if: `truth` is missing from the options, fewer than 2 or more than 4 remain, any option is longer than `OPTION_MAX`, or `q` is empty.
  - Set `answer` to the truth's index.
- `predictAt` returns `null` when:
  - the lesson has no `predict`;
  - `i < 1`, since step 0 is the problem;
  - `i + 1 >= steps.length - 1`, since the next step would be the recap or nothing.
  - Otherwise it returns `lesson.predict(steps, i)`.

- [ ] **Step 1: Write the failing tests** in `ask.test.ts`:
  - `makeAsk("q?", [5, 2, 9], 2, "w")` → `{options: ["2","5","9"], answer: 0}`.
  - `makeAsk("q?", ["Yes","No"], "No", "w").answer` is `1`.
  - Duplicates: `makeAsk("q?", [3, 3, 4], 4, "w")!.options` is `["3","4"]`.
  - Returns `null` for: truth not among the options; only one option after dedupe; 5 options; a 61-character option; an empty `q`.
  - `predictAt`:
    - with a stub lesson whose `predict` always returns an Ask, over 5 steps, it returns null for `i=0`, `i=3` and `i=4`, and an Ask for `i=1` and `i=2`;
    - with no `predict`, it is null for all `i`.
  - `askCount` counts the non-null results.
- [ ] **Step 2: Run** `npx vitest run src/engine/ask.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `ask.ts` and the `types.ts` additions as specified.
- [ ] **Step 4: Run** `npx vitest run src/engine/ask.test.ts && npx tsc -b`. Expected: PASS, with no type errors.
- [ ] **Step 5: Commit** `feat(predict): Ask type, makeAsk and predictAt`.

### Task 2: Question templates for all 49 lessons

**Files:**
- Modify: `src/lessons/sortkit.ts`, `graphkit.ts`, `dpkit.ts`, `treekit.ts` (add helpers)
- Create: `src/lessons/askkit.ts`, with helpers for lessons that have no scene kit
- Modify: every `src/lessons/<id>/index.ts`, to wire `predict`
- Create: `src/lessons/predict.test.ts`, with helper unit tests
- Modify: `src/lessons/lessons.test.ts`, adding coverage checks to the per-lesson `describe.each`

**Interfaces:**
- Consumes: `makeAsk` and `Ask` from Task 1.
- Produces: `predict` on every lesson in `LESSONS`. Each kit exports the helpers its lessons use. Names are the implementer's choice, but each helper is a pure `(cur: Step<S>, next: Step<S>, …) => Ask | null` that reads the truth from `next.state` or `next.kind`/`next.op` and never from prose.

**Where the questions go.** Ask before a step whose outcome is a decision: `check`, `move`, `found`, `empty`, a DP cell write, or a graph relax. Never ask before `problem` or `recap`. Aim for one question per 3–6 steps, not one at every step. Per-kit templates, with the truth source for each:

| Kit / lessons | Question | Truth from |
|---|---|---|
| sortkit (bubble, selection, insertion, quick) | "Do these two swap?" Yes / No | `next.state.swaps > cur.state.swaps` |
| sortkit (selection, merge, counting) | "Which value is placed next?" (2–4 values from the live array) | the value at the index newly added to `next.state.done`, or newly written to `a`/`aux` |
| graphkit (bfs, dfs, topological-sort) | "Which node is visited next?" (the frontier and neighbours, ≤4) | the node that newly turns visited/active in `next.state` |
| graphkit (dijkstra, kruskal-and-prim) | "Does dist[X] change?" / "Is edge X–Y kept?" Yes / No | `next.kind === "add"` (improved/taken) vs `"check"` (kept/skipped) |
| graphkit (union-find, representations) | "Are X and Y already joined?" / "Which list gains an entry?" | the next step's kind/op, or its state |
| dpkit (fibonacci, climbing-stairs, coin-change, knapsack, lcs, edit-distance) | "What goes in this cell?" (the truth plus up to 3 distinct neighbour or candidate values) | the cell that goes from `UNSET` to a value between `cur.state` and `next.state` |
| dpkit (bit-manipulation, greedy-intervals) | "What is the result bit?" / "Is this interval taken?" | the next state's value, or `next.kind` |
| treekit (bst, avl-rotations, tree-traversals, trie, autocomplete, segment-tree) | "Go left or right?" / "Which node is next?" / "Which rotation?" | the next active node relative to the current one, or `next.op` |
| treekit (binary-heap, heap-sort) | "Does it swap with its parent/child?" Yes / No | `next.kind` / the heap array in `next.state` |
| askkit, row/list lessons (the other 20) | Lesson-specific: binary search "Which half is kept?"; two-pointers "Which pointer moves?"; hash tables "Hit or empty slot?"; stack/queue "Which value comes out?"; sliding-window "Does the window grow or shrink?"; linear search, prefix-sums, strings, linked lists and so on, each with one template | `next.kind`, `next.op` or `next.state` |

`askkit.ts` holds the shared builders: `yesNo(q, truth: boolean, why)`, `pickValue(q, truth, pool, why)` (which takes up to 3 distinct non-truth values from `pool`), and `leftRight(q, truth: "left"|"right", why)`. All of them build on `makeAsk`.

The `why` is one short sentence in the lesson's own words, e.g. "5 > 3, so the larger value moves right." It is built from values in `cur`/`next`, not copied from `next.text` (the reveal shows that text anyway).

- [ ] **Step 1: Write the failing coverage tests** in `lessons.test.ts`, inside the existing `describe.each`:
  - `it("asks at least two questions on its default run")`: `askCount(lesson, run(lesson, lesson.defaultText)) >= 2`.
  - `it("keeps every question valid on every preset")`: for each text in `texts` and each `i`, `predictAt(lesson, steps, i)`, if non-null:
    - has 2–4 options, each ≤ `OPTION_MAX`;
    - `answer` is in range;
    - the options are unique;
    - `checkText(q, …, new Set())`, `checkText(why, …)` and `checkText` on each option all return `[]`;
    - `steps[i+1].kind` is not `"recap"`.
  - `it("does not always put the answer in the same slot")`: across every question in the default run and all presets, the set of `answer` indices has at least 2 members.
  - `it("survives its smallest input")`: take the shortest text in `texts`, then run `predictAt` over every `i` of its steps without throwing.
- [ ] **Step 2: Run** `npx vitest run src/lessons/lessons.test.ts`. Expected: FAIL for all 49 lessons, since none has `predict` yet.
- [ ] **Step 3: Write the failing helper unit tests** in `predict.test.ts`. There is one truth test per kit helper, each built from a real generator, for example:
  - bubble sort on `[3, 1]`: the question before the first compare's outcome has answer "Yes", and on `[1, 3]` "No";
  - knapsack on the small input from the existing "names knapsack cells" test: the "What goes in this cell?" truth equals the value in `next.state.grid` at the written cell;
  - dijkstra on its default: before a relax step, the answer is "Yes" exactly when `steps[i+1].kind === "add"`;
  - bst: "Go left or right?" matches the comparison of the inserted key with the current node's key;
  - binary search on `1,3,5,7,9` with target 7: "Which half is kept?" answers "Right half".
- [ ] **Step 4: Implement** the kit helpers, `askkit.ts` and each lesson's `predict`, one kit at a time. After each kit, run `npx vitest run src/lessons` and commit, in this order: sortkit, then dpkit, graphkit, treekit, and last the askkit lessons. Five commits, e.g. `feat(predict): sort lesson questions`.
- [ ] **Step 5: Run** `npx vitest run && npx tsc -b && npx vite build`. Expected:
  - all tests pass;
  - the build's entry chunk contains no lesson template code. Check with `grep -c "Which half" dist/assets/index-*.js`, expected `0`.
- [ ] **Step 6: Commit** any remaining wiring as `test(predict): coverage over all 49 lessons`.

### Task 3: `usePredict` state hook and flags

**Files:**
- Modify: `src/hooks/useStoredFlag.ts` (add `PREDICT_KEY = "tracepoint-predict"` and `PREDICT_OFFERED_KEY = "tracepoint-predict-offered"`; `resetTips` also clears `PREDICT_OFFERED_KEY`, and leaves `PREDICT_KEY` alone)
- Create: `src/app/usePredict.ts`
- Test: `src/app/usePredict.test.ts`, plus an added case in `src/hooks/useStoredFlag.test.ts`

**Interfaces:**
- Consumes: `predictAt` from Task 1; `useStoredFlag`.
- Produces:
  ```ts
  export type PredictPick = { pick: number | null };     // null = "Show me"
  export interface PredictApi {
    on: boolean; setOn(v: boolean): void; toggle(): void;
    offered: boolean; markOffered(): void;
    askAt(i: number): Ask | null;                        // null when off, or none at i
    open(i: number): Ask | null;                         // askAt(i) and not yet answered
    picked(i: number): PredictPick | undefined;
    answer(i: number, pick: number | null): void;        // records once; later calls ignored
    hidden(j: number, idx: number): boolean;             // open(idx) !== null && j > idx
  }
  export function usePredict<S>(lesson: Pick<Lesson<unknown,S>,"predict">, steps: Step<S>[], runKey: string): PredictApi;
  ```
- `hidden`: while a question is open at `idx`, every step after `idx` is hidden. Once it is answered, or when predict is off, nothing is hidden.
- `runKey` is the parsed input text. When it changes, the answered map resets.

- [ ] **Step 1: Write the failing tests** with `renderHook`:
  - off by default: `askAt(1)` is null even when the lesson asks;
  - after `setOn(true)`, `open(1)` returns the Ask;
  - `answer(1, 2)` then `answer(1, 0)` leaves `picked(1)` at `{pick: 2}`;
  - `open(1)` is null after answering;
  - `hidden(2, 1)` is true before answering and false after;
  - a rerender with a new `runKey` clears `picked(1)`;
  - `toggle()` writes `tracepoint-predict` to localStorage;
  - `resetTips()` removes `tracepoint-predict-offered` but not `tracepoint-predict`.
- [ ] **Step 2: Run** `npx vitest run src/app/usePredict.test.ts src/hooks`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the answered map in `useState<Map<number, PredictPick>>`, reset in an effect keyed on `runKey`. Memoise `askAt` per `steps`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(predict): usePredict state and stored flags`.

### Task 4: Predict UI in the explain pane

**Files:**
- Create: `src/app/Predict.tsx` (`PredictAsk`, `PredictResult`, `PredictOffer`)
- Modify: `src/app/LessonPage.tsx` (explain section, `.nav`, phone step bar, stage-control toggle, scrubber name/title masking, live region)
- Modify: `src/app.css`
- Test: `src/app/Predict.test.tsx`; extend `src/app/controls.test.tsx` or `announce.test.tsx` for the LessonPage integration

**Interfaces:**
- Consumes: `PredictApi` (Task 3); the existing `railName`, `said` live region, `Scrubber` props `name(i)`/`title(i)`, and `.stage-ctl`.
- Produces:
  ```ts
  PredictAsk({ ask, onPick(n: number), onSkip() })            // open question
  PredictResult({ ask, pick: number | null })                  // answered state, shown on step i when revisited AND as a one-line result at the top of step i+1's explain
  PredictOffer({ onYes(), onNo() })                            // one quiet line + two buttons
  ```

**Behaviour:**
- **The open question.** At step `idx`, with `api.open(idx)`, the explain pane shows the step as usual. Below `.idea` it adds `PredictAsk`:
  - a `.ask` block with the same left rule as `.idea`, a `small` label "Predict", the question `p#ask-q`, and option buttons in a vertical list, numbered `1`–`4` with `Kbd`;
  - a "Show me" text button.
  - The Next button's label becomes "Show me" (with no stop name).
  - The phone step bar's name reads `Step N/M · ?`.
- **Answering.** It calls `api.answer(idx, n)`, then `player.jump(idx + 1)`.
  - Step `idx+1`'s explain starts with `PredictResult`: "✓ Right: {option}", or "Not quite. You picked {pick}; it was {answer}. {why}".
  - The result always has an icon (`Icon` check or cross) and words.
  - The live region text becomes that result plus the step's usual `said`.
- **"Show me".** It calls `api.answer(idx, null)` and jumps. There is no result line.
- **Revisiting** step `idx` after an answer shows `PredictResult` in place of the question, with the options listed and the pick and the answer marked (`aria-disabled`).
- **The scrubber.** LessonPage passes `name={(i) => api.hidden(i, idx) ? "?" : railName(i)}` and `title={(i) => api.hidden(i, idx) ? "Hidden until you answer" : step title}`.
- **The offer.** It shows when `!api.on && !api.offered && idx >= 3 && view === "trace"`, as one line: "Want to guess each move before it's shown?", followed by [Turn on predict] [No thanks]. Both buttons call `markOffered()`, and Yes also calls `setOn(true)`.
- **The stage toggle.** A "Predict" button in `.stage-ctl` with `aria-pressed={api.on}`.
- **CSS (`src/app.css`):**
  - `.ask` reuses the `.idea` rule; the options are full-width buttons, 44px on `(pointer: coarse)`;
  - the picked-wrong option gets `background: var(--wrong-chip)`;
  - the right mark uses `color: var(--done)`;
  - at ≤560px, `.ask` gets an `order` so it sits directly above `nav.stepbar`;
  - nothing under 11px, and no new colours.
- **Focus.** When a question opens, focus moves to `#ask-q` (`tabIndex={-1}`). After an answer, focus moves to the revealed step's h2, the same as the existing step-change focus.

- [ ] **Step 1: Write the failing component tests** in `Predict.test.tsx`:
  - each option button has `aria-describedby="ask-q"`;
  - clicking option 2 calls `onPick(1)`;
  - "Show me" calls `onSkip`;
  - `PredictResult` with a wrong pick renders the text "Not quite", both option labels, the `why`, and an icon with an accessible name;
  - a right pick renders "Right" and has no `wrong` class anywhere.
- [ ] **Step 2: Write the failing LessonPage tests.** Use binary-search at `#/binary-search/2` with `localStorage["tracepoint-predict"]="1"`:
  - the question is visible;
  - the Next button's text is "Show me";
  - the scrubber knob/tooltip for step 3 does not contain step 3's real title;
  - clicking the right option lands on step 3 with "Right" and the live region containing "Right";
  - going back to step 2 shows the answered state and Next shows the real stop name.
  - The offer appears at step 4 when both flags are unset; "No thanks" hides it, and it stays hidden after a remount.
- [ ] **Step 3: Run** `npx vitest run src/app`. Expected: FAIL.
- [ ] **Step 4: Implement** `Predict.tsx`, the LessonPage wiring and the CSS.
- [ ] **Step 5: Run** `npx vitest run && npx tsc -b`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(predict): question, result and offer in the trace pane`.

### Task 5: Player hold and keys

**Files:**
- Modify: `src/engine/usePlayer.ts` (`timerArmed` gains `hold`; `usePlayer(last, idx, setIdx, active, hold = false)`)
- Modify: `src/hooks/useKeyboard.ts` (handlers `predict?()`, `pick?(n: number)` and `enter?()`)
- Modify: `src/app/LessonPage.tsx` (pass `hold = api.open(idx) !== null`; wire the keys; the key legend lists `P predict` and, while a question is open, `1–4 answer · Enter show me`)
- Test: `src/engine/usePlayer.test.ts` (if missing, create it next to `controls.test.tsx` per the existing pattern), `src/hooks/useKeyboard.test.ts`

**Interfaces:**
- Consumes: `PredictApi` (Task 3).
- Produces:
  - `timerArmed(playing, active, idx, last, hold = false)` returns `playing && active && !hold && idx < last`.
  - While `hold` is true, a playing player sets `playing` to false. It pauses rather than skipping.
  - `makeKeyHandler` keys:
    - `p`/`P` → `predict?.()`;
    - `1`–`4` → `pick?.(n - 1)`, but only when `pick` is defined;
    - `Enter` → `enter?.()`, but only when it is defined and the target is not a button, link or input. That way Enter on a focused option still presses that option.
  - The existing ignore rules (inputs, dialogs, tablists) still apply.
- In LessonPage, while a question is open:
  - → and the Next button call skip (`answer(idx, null)` + jump) instead of a plain next;
  - `pick` is defined only while a question is open;
  - `enter` = skip.

- [ ] **Step 1: Write the failing tests:**
  - `timerArmed(true, true, 1, 5, true)` is false;
  - with `renderHook` and fake timers, `usePlayer(5, 1, set, true, true)` after `toggle()` → `playing` becomes false and `set` is not called after the timer;
  - the keyboard handler with `pick` set calls `pick(2)` on key `3`, and with `pick` undefined ignores key `3`;
  - `P` calls `predict`;
  - `Enter` on a `<button>` target does not call `enter`.
- [ ] **Step 2: Run** `npx vitest run src/engine src/hooks`. Expected: FAIL.
- [ ] **Step 3: Implement** as specified.
- [ ] **Step 4: Add a LessonPage test:** with predict on and the question open at binary-search step 2, pressing → leaves no answer recorded as right or wrong and lands on step 3 with no result line, and Play does not advance past step 2.
- [ ] **Step 5: Run** `npx vitest run && npx tsc -b && npx vite build`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(predict): autoplay holds at questions; P, 1–4 and Enter keys`.

### Task 6: Docs and visual check

**Files:**
- Modify: `CLAUDE.md`, adding a "Predict mode" note under the lesson rules: every lesson must define `predict`; the truth comes from the next step's state; the limits.
- Modify: `docs/specs/cycle2-brief.md`, setting the status line to "C1 built" and filling in the "exact decision-step selection per kit" decision from Task 2's table.

- [ ] **Step 1: Shots.** With `npx vite preview` on 4173, or the `preview` launch config, and predict turned on, take browser shots at 1440×900, 1024×768 and 375×812 (reset the viewport afterwards) of:
  - binary-search/2: an open question;
  - bubble-sort: a wrong answer revealed;
  - knapsack: a cell question;
  - dijkstra: a relax question;
  - lcs: a question on a phone.
  - Check: the options are legible, the question is above the step bar on the phone, the picture stays visible, no colour-only feedback, and no layout shift in the stage.
- [ ] **Step 2: Run** `npx vitest run && npx tsc -b && npx vite build` one last time. Expected: all green.
- [ ] **Step 3: Commit** `docs(predict): CLAUDE.md rules and brief status`, then push the branch and open the PR. Do not merge.
