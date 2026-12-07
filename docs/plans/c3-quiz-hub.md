# C3 Quiz Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `#/quiz` page runs a calm review session of 5–10 questions, drawn from the lessons the learner has finished. Questions are spread across lessons. A missed question comes back sooner and a known one later, using Leitner boxes kept in localStorage.

**Architecture:**
- **Pure core in `src/review/`:**
  - `leitner.ts` holds the day number, grading and storage.
  - `session.ts` holds question ids, each lesson's pool, lesson picking and session building.
  - No React in either file.
- **Shared question UI:** the option list, the result block and the key handling are lifted out of `CheckView` into `QuestionParts.tsx`. The check tab and the quiz then share one implementation.
- **Predict picture:** `PredictWell.tsx` draws the lesson's scene at step `i` and glides to `i + 1` once the question is revealed.
- **The page itself:** a lazy `QuizPage.tsx` is a small state machine (empty, start, loading, question, summary, error). It sits on the route `/quiz`, and the top-nav Quiz tab becomes a `NavLink`.

**Tech Stack:** React 18, Vite 5, strict TypeScript, Vitest. There is no Testing Library. Tests use `src/test/hookHarness` (`mount`, `walk`, `text`) and `renderToStaticMarkup`. HashRouter.

**Spec:** `docs/specs/c3-quiz-hub.md` is the approved design and is binding. Its parent is `docs/specs/cycle2-brief.md` §4 item 3, §5 "Quiz hub" and §6.

## Rulings for review (the spec leaves these open)

1. **"Quizzed longest ago" is derived, not stored.** For an entry, last answered = `due − INTERVALS[box]`. A lesson's last quiz day is the max of that over its stored ids. A lesson with no stored ids counts as never quizzed.
2. **Lesson picking is one comparator.** The order is:
   1. due count, descending;
   2. stored-id count, ascending (fewer stored means more new questions);
   3. last quiz day, ascending;
   4. curriculum order (`LESSON_META` index).

   Taking the first 4 gives the spec's three tiers in order.
3. **Padding stops at 5.** The pad list (remaining uncapped new questions, then not-yet-due questions by soonest due) only fills a short session up to 5. It never fills to 10.
4. **"Show me" is pick `-1`.** It grades as a miss. Its verdict reads "Answer shown" with the `warn` icon, never "Not quite", because the learner did not guess. In the summary it counts as not right.
5. **A session that comes out with zero questions after loading** shows the Empty state's message variant ("Nothing to review yet") plus the link. That happens when every finished lesson has no predict asks and no check. It does not show the error state, because retrying would not help.
6. **`isFinished` moves to one place.** `isFinished(progress, id)` is exported from `src/review/session.ts`. `GuidePage`'s local `isDone` is replaced by it. `CourseSidebar` keeps its own version, because it also counts the live step on the open page.
7. **The predict sentence is `step.title`.** This is the same caption the theory Walkthrough shows beside `stepName`.
8. **Loading comes before Start, not after it.** The spec's Start line needs an exact N, and N is only known once the picked lessons' pools are built. So the page loads the chunks as soon as it opens, showing the `aria-busy` Loading state, and then shows Start with the exact count. Chunks are usually already cached, so the wait is short. If this is wrong, the cost is a small reorder of states inside `QuizPage`.

## Global Constraints

- Route `#/quiz`. The top-nav Quiz tab becomes a link and loses its `soon` tag. Practice stays disabled. Quiz shows at every width, including 560px and below.
- A session has 5–10 questions, with no timer, interleaved so that no two adjacent questions come from the same lesson when another order allows it. Predict questions keep step order within a lesson.
- The pool is `predictAt` on the default run plus `buildCheck(lesson)`, from finished lessons only. There are no new question types and no custom-input runs.
- Question ids are `<lessonId>:p:<i>` (0-based step `i`, the ask before the move `i → i + 1`) and `<lessonId>:c:<n>` (0-based index into `buildCheck`). Stored ids that no longer resolve are dropped silently when their lesson loads.
- "Finished" means `(progress[id] ?? 0) >= Math.max(1, (META_BY_ID[id]?.steps ?? 1) - 1)`.
- Storage key `tracepoint-review`, holding `Record<questionId, { box: 1..5; due: number }>`. `due` is a local calendar day number (days since epoch in local time).
  - Intervals by box: 1 → 0 days, 2 → 1, 3 → 3, 4 → 7, 5 → 21.
  - A right answer moves the question up one box (cap 5) and sets due = today + interval.
  - A wrong answer or "Show me" moves it to box 1, due today.
  - Each answer is saved as it is given.
  - Storage is read inside try/catch and validated; anything malformed loads as empty. "Show tips again" does not clear it.
- Session building:
  - Pick up to 4 lessons and load their chunks in parallel, skipping any that fail.
  - Candidate order: due questions (lowest box, then oldest due), then new questions (at most 3 per lesson).
  - Pad per Ruling 3, then take at most 10.
- Start line: `N questions from L lessons · about M min`, where M = ceil(N × 0.4). Progress line `Question 2 of 8`, with the lesson name as a crumb. Summary score `6/8 right`.
- The predict well uses `--surface-2`, is 240px tall on phones, and draws no lens. Answering glides the camera to `i + 1`. "Show me" is Enter before answering. Reduced motion turns the glide into a cut.
- Keys: 1–4 pick and Enter goes on. Focus moves to the question when it opens and to the result after answering. One live region. Feedback is a word plus an icon, never colour alone. A wrong pick takes `--wrong-chip`.
- Summary has a Revisit list:
  - a missed predict links to `#/<id>/<i + 1>`;
  - a missed check links to `#/<id>/check`;
  - then the per-question list;
  - then the buttons "Another round" and "Back to the course".
- Document title `Quiz · Tracepoint`. The h1 is focused on open.
- The quiz never touches progress, `tracepoint-checks` or the explorer.
- No dashboards, charts, streaks, points or confetti. Scores are quiet counts.
- Lesson code stays out of the entry bundle: the quiz loads chunks through `src/lessons/load.tsx`, and `QuizPage` itself is `React.lazy`.
- Every string the quiz shows passes `checkText`.
- Project rules (CLAUDE.md):
  - JetBrains Mono only.
  - Tokens only; no raw colours outside `tokens.css`.
  - No `!important`.
  - Nothing under 11px.
  - 44px targets on coarse pointers.
  - 4.5:1 contrast.
  - Never commit `tsconfig.tsbuildinfo`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Corrupt or hostile storage** must load as `{}` and never crash the page. Cases:
   - non-JSON;
   - an array;
   - `box: 0`, `box: 6` or `box: 2.5`;
   - `due: "x"`;
   - `localStorage` throwing on read or write.

   Test in Task 1.
2. **Day boundaries.** `today()` counts local calendar days, so 23:59 and 00:01 on consecutive local days differ by exactly 1. This must hold across a DST change too. Test in Task 1 with `new Date(2026, 2, 28, 23, 59)` vs `new Date(2026, 2, 29, 0, 1)`, and with `(2026, 9, 24, 23, 59)` vs `(2026, 9, 25, 0, 1)`.
3. **Double answers.** Pressing `1` twice, or `1` then a click on the same question, must grade and save once. Test in Task 5: two picks on one question leave a single stored entry at box 2, not box 3.
4. **Stale data:**
   - a progress entry for an id no longer in `LESSON_META` is never finished and never picked;
   - a stored `lesson:p:999` id is pruned once its lesson loads and never shown.

   Test in Task 2.
5. **Keys outside a question:** on the start, summary and loading states, `1`–`4` do nothing, and Enter on a focused button presses only that button. Test in Task 5.

---

### Task 1: Leitner storage and grading

**Files:**
- Create: `src/review/leitner.ts`
- Create: `src/hooks/useReview.ts`
- Test: `src/review/leitner.test.ts`

**Interfaces:**
- Produces:
  - `REVIEW_KEY = "tracepoint-review"`
  - `type Box = 1 | 2 | 3 | 4 | 5`
  - `interface Entry { box: Box; due: number }`
  - `type Review = Record<string, Entry>`
  - `INTERVALS: Record<Box, number>` = `{1: 0, 2: 1, 3: 3, 4: 7, 5: 21}`
  - `today(now?: Date): number`: the local calendar day number, `Date.UTC(y, m, d) / 86_400_000` built from the local `getFullYear/getMonth/getDate`.
  - `grade(entry: Entry | undefined, right: boolean, day: number): Entry`
  - `lastSeen(e: Entry): number`, which returns `e.due - INTERVALS[e.box]`.
  - `loadReview(): Review` and `saveReview(r: Review): void`, both inside try/catch.
  - In `src/hooks/useReview.ts`: `useReview(): [Review, (id: string, right: boolean) => void, (r: Review) => void]`. These are the state, the grade-and-save-now function, and replace-and-save (used for pruning).

- [ ] **Step 1: Write the failing tests** in `src/review/leitner.test.ts`:
  - `grade(undefined, true, 100)` → `{box: 2, due: 101}`
  - `grade({box: 4, due: 90}, true, 100)` → `{box: 5, due: 121}`
  - `grade({box: 5, due: 90}, true, 100)` → `{box: 5, due: 121}`
  - `grade({box: 3, due: 90}, false, 100)` → `{box: 1, due: 100}`
  - `grade(undefined, false, 100)` → `{box: 1, due: 100}`
  - `today(new Date(2026, 2, 29, 0, 1)) - today(new Date(2026, 2, 28, 23, 59)) === 1`, the same for `(2026, 9, 25, 0, 1)` vs `(2026, 9, 24, 23, 59)`, and two times on one local day are equal.
  - `lastSeen({box: 3, due: 50}) === 47`
  - Load cases (stub `localStorage` as the existing `useChecks` test does):
    - `"{"` → `{}`;
    - `"[]"` → `{}`;
    - `{a: {box: 0, due: 1}, b: {box: 6, due: 1}, c: {box: 2.5, due: 1}, d: {box: 2, due: "x"}, e: {box: 2, due: 5}}` → `{e: {box: 2, due: 5}}`;
    - a `getItem` that throws → `{}`;
    - a `setItem` that throws does not throw out of `saveReview`.
  - `useReview` (via `mount`): calling grade `("x:c:0", true)` stores the entry in `localStorage[REVIEW_KEY]` at once.

- [ ] **Step 2: Run `npx vitest run src/review/leitner.test.ts`.** Expected: FAIL, because the module is missing.
- [ ] **Step 3: Implement `leitner.ts` and `useReview.ts`** to the interfaces above. Validation keeps an entry only if `box` is an integer from 1 to 5 and `due` is a finite integer. Copy `useChecks`'s structure.
- [ ] **Step 4: Run the tests again.** Expected: PASS. Then run `npx tsc --noEmit`, which must be clean.
- [ ] **Step 5: Commit** with the message `feat(review): Leitner boxes in tracepoint-review`.

### Task 2: Question pool and session building

**Files:**
- Create: `src/review/session.ts`
- Modify: `src/app/GuidePage.tsx:203` (use `isFinished`)
- Test: `src/review/session.test.ts`

**Interfaces:**
- Consumes (from Task 1): `Review`, `Entry`, `INTERVALS`, `lastSeen`.
- Consumes (existing):
  - `predictAt(lesson, steps, i): Ask | null` from `src/engine/ask.ts`;
  - `buildCheck(lesson): CheckQ[]` from `src/check/build.ts`;
  - `defaultRun(lesson): AnyStep[]` from `src/app/Walkthrough.tsx`;
  - `LESSON_META` and `META_BY_ID` from `src/lessons/meta.ts`;
  - `Progress` from `src/hooks/useProgress.ts`.
- Produces:
  - `type QKind = "p" | "c"`
  - `qid(lessonId: string, kind: QKind, n: number): string`
  - `parseQid(id: string): { lessonId: string; kind: QKind; n: number } | null`. Lesson ids contain `-` but never `:`, so split on the last two `:`.
  - `interface PoolQ { id: string; lessonId: string; kind: QKind; n: number; q: string; options: string[]; answer: number; why: string }`. For a predict question, `n` is the 0-based step `i`.
  - `isFinished(progress: Progress, id: string): boolean`
  - `finishedIds(progress: Progress): string[]`, in curriculum order.
  - `poolFor(lesson: AnyLesson): PoolQ[]`, with predicts in step order followed by checks in `buildCheck` order.
  - `pickLessons(finished: string[], review: Review, day: number, max = 4): string[]`, per Ruling 2. "Due" means an entry with `due <= day`.
  - `pruneReview(review: Review, lessonId: string, valid: Set<string>): Review`. It drops this lesson's ids that are not in `valid`, and returns the same object when nothing was dropped.
  - `buildSession(pools: PoolQ[][], review: Review, day: number): PoolQ[]`

- [ ] **Step 1: Write the failing tests** in `src/review/session.test.ts`. Use two or three tiny fake pools built by hand as `PoolQ[]`, plus one real lesson loaded from its folder for `poolFor`:
  - `parseQid(qid("kruskal-and-prim", "p", 4))` round-trips; `parseQid("x")` and `parseQid("a:z:1")` → `null`.
  - `poolFor(real lesson)`:
    - every `p` id resolves, meaning `predictAt(lesson, defaultRun(lesson), n)` is not null and has the same `q`;
    - every `c` id indexes `buildCheck`;
    - predict `n` values are increasing.
  - `isFinished`:
    - `{}` → false;
    - progress at `steps - 1` → true;
    - an id missing from `META_BY_ID` → false.
  - `pickLessons`:
    - a lesson with 2 due entries comes before one with 0 due;
    - among lessons with 0 due, fewer stored ids comes first;
    - ties go by `LESSON_META` order;
    - at most `max` are returned.
  - `buildSession`:
    - due questions come first, by box ascending then due ascending;
    - at most 3 new questions per lesson in the primary list;
    - one lesson with 8 new questions and nothing stored gives exactly 5 (padding, Ruling 3);
    - one lesson with 4 questions total gives 4;
    - never more than 10;
    - with three lessons, no two adjacent questions share `lessonId` when that is possible;
    - within a lesson, predict `n` values ascend.
  - `pruneReview` drops `"<id>:p:999"` and keeps valid ids and other lessons' ids.

- [ ] **Step 2: Run `npx vitest run src/review/session.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement `session.ts`.** Write `buildSession` as follows:

  ```
  primary = [due: box asc, due asc] ++ [new, ≤3 per lesson, pool order]
  if primary.length < 5: primary ++= ([new beyond cap] ++ [not-yet-due: due asc]) until length 5
  chosen  = primary.slice(0, 10)
  per lesson: sort chosen by (kind p before c, then n asc)
  interleave: repeat { from lessons ≠ previous lesson, take the one with most remaining
              (tie: earliest first appearance in chosen); emit its next question }
              if only the previous lesson remains, emit from it
  ```

  Swap `GuidePage`'s `isDone` for `isFinished(progress, id)`.
- [ ] **Step 4: Run `npx vitest run src/review src/app/GuidePage.test.tsx`.** Expected: PASS. Then run `npx tsc --noEmit`, which must be clean.
- [ ] **Step 5: Commit** with the message `feat(review): question pool, lesson picking and session order`.

### Task 3: Lift the shared question parts out of CheckView

**Files:**
- Create: `src/app/QuestionParts.tsx`
- Modify: `src/app/CheckView.tsx`, `src/app/CheckView.test.tsx`, `src/app/CheckView.markup.test.tsx` (imports only)

**Interfaces:**
- Produces, from `QuestionParts.tsx`:
  - `type AskLike = { q: string; options: string[]; answer: number; why: string }`. Both `CheckQ` and `Ask` satisfy it.
  - `plain(text)`, moved unchanged.
  - `resultLine(q: AskLike, pick: number): string`. Same behaviour as today, plus pick `-1` → `"The answer is X. why"`.
  - `checkKey(e, keys)` and `type Keys`, moved unchanged.
  - `useQuestionKeys(keys: Keys)`, which is today's `useCheckKeys` renamed and exported.
  - `<Options q pick onPick describedBy />`: the `ol.opts` list. When `pick === -1`, the answer is marked "The answer" and nothing is marked as the pick.
  - `<Result q pick resultRef />`: the `div.check-result` block. Its verdict is "Right" with `check`, "Not quite" with `warn`, or for `-1` "Answer shown" with `warn`.
- `CheckView` renders through these with identical markup. Its existing tests pass with import paths changed only.

- [ ] **Step 1: Write the failing tests** in `src/app/QuestionParts.test.tsx`:
  - `resultLine({q: "Q", options: ["a", "b"], answer: 1, why: "Because."}, -1) === "The answer is b. Because."`
  - `renderToStaticMarkup(<Result … pick={-1} />)` contains "Answer shown" and not "Not quite".
  - `<Options … pick={-1} />` marks exactly one option with `aria-label="The answer"`, and all its buttons are disabled.
- [ ] **Step 2: Run `npx vitest run src/app/QuestionParts.test.tsx`.** Expected: FAIL.
- [ ] **Step 3: Move the code and refactor `CheckView` to use it.** Do not change its markup or class names.
- [ ] **Step 4: Run `npx vitest run src/app`.** Expected: everything passes, including the unchanged CheckView assertions. Then run `npx tsc --noEmit`, which must be clean.
- [ ] **Step 5: Commit** with the message `refactor(check): share option list, result and keys`.

### Task 4: Predict well

**Files:**
- Create: `src/app/PredictWell.tsx`
- Modify: `src/styles/` (the stylesheet holding `.walk-stage` and `.check`; add `.quiz-well`)
- Test: `src/app/PredictWell.test.tsx`

**Interfaces:**
- Consumes:
  - `SceneFit` from `src/iso/SceneFit`;
  - `CameraContext` and `Shot` from `src/iso/IsoScene`;
  - `stepName` and `runOpOf` from `src/engine/stepName`.

  These are used exactly as `Walkthrough.tsx:58-69` uses them: frames `[run[i], run[i + 1]]`, with `CameraContext` value `boxes?.[revealed ? 1 : 0] ?? null`.
- Produces: `PredictWell({ lesson, run, i, revealed }: { lesson: AnyLesson; run: AnyStep[]; i: number; revealed: boolean })`. It renders a `figure.quiz-well` containing:
  - a caption with `stepName(run, k, runOpOf(run))` and `run[k].title`, where `k = revealed ? i + 1 : i`;
  - the stage with `<lesson.Scene step={run[k]} />`;
  - a hidden `SceneFit` for the two frames.

  No lens and no controls.

- [ ] **Step 1: Write the failing test.** Use a real lesson via `primeLessons` and `renderToStaticMarkup`:
  - with `revealed: false`, the output contains `run[i].title`;
  - with `revealed: true`, it contains `run[i + 1].title`;
  - the figure has an `aria-label` of `Diagram for step ${k + 1}`.
- [ ] **Step 2: Run `npx vitest run src/app/PredictWell.test.tsx`.** Expected: FAIL.
- [ ] **Step 3: Implement `PredictWell` and `.quiz-well`.**
  - Background `var(--surface-2)`, hairline border as `.walk-fig`.
  - The stage is 240px tall at `max-width: 560px`; on desktop use the builder's call (spec §6).
  - Check that the existing camera transition already drops to a cut under `prefers-reduced-motion`; if not, add the rule there.
- [ ] **Step 4: Run the test again.** Expected: PASS. Then run `npx tsc --noEmit`, which must be clean.
- [ ] **Step 5: Commit** with the message `feat(quiz): predict well with the lesson scene`.

### Task 5: Quiz page states

**Files:**
- Create: `src/app/QuizPage.tsx`
- Modify: the stylesheet holding `.check` (quiz page layout rules, reusing the `.check*` classes)
- Test: `src/app/QuizPage.test.tsx`

**Interfaces:**
- Consumes:
  - Task 1: `useReview` and `today`.
  - Task 2: `finishedIds`, `pickLessons`, `poolFor`, `pruneReview` and `buildSession`.
  - Task 3: `Options`, `Result`, `resultLine` and `useQuestionKeys`.
  - Task 4: `PredictWell`.
  - Existing: `loadLesson`.
- Produces:
  - `default function QuizPage({ progress }: { progress: Progress })`
  - The pure, exported state views, each tested by markup:
    - `QuizEmpty({ nextId }: { nextId: string })`
    - `QuizStart({ n, lessons, onStart }: { n: number; lessons: string[]; onStart(): void })`
    - `QuizSummary({ qs, picks, onAgain }: { qs: PoolQ[]; picks: number[]; onAgain(): void })`
  - `revisit(qs: PoolQ[], picks: number[]): { lessonId: string; href: string }[]`. It lists one entry per lesson with a miss, using that lesson's first miss: a predict gives `/${id}/${n + 1}` and a check gives `/${id}/check`.
- The flow follows Ruling 8: open → Loading → Start (exact N) → questions → Summary. "Another round" rebuilds from the fresh review state, which goes through Loading again, then Start.
- Grading calls `grade(id, pick === q.answer)` once per question, guarded by "no pick recorded yet" (Review Focus 3). After the pools load, `pruneReview` runs for each loaded lesson and saves only if something changed.
- The Error state appears when every picked chunk fails. It shows one line and a "Try again" button, which re-runs the load.
- Titles and focus:
  - `document.title = "Quiz · Tracepoint"` on mount.
  - The h1 `Quiz` (`tabIndex={-1}`) is focused on open.
  - The question stem is focused when a question opens, and the result after answering.
  - One `aria-live="polite"` region speaks `resultLine` and the final `6 of 8 right.`

- [ ] **Step 1: Write the failing tests** in `src/app/QuizPage.test.tsx`, using `setLoadersForTest` with 2 small real lessons and `localStorage` stubs:
  - `QuizEmpty` markup links to `#/<first unfinished>`. The page with `progress = {}` renders it.
  - `QuizStart({n: 8, lessons: ["Stack", "Queue"]})` contains `8 questions from 2 lessons · about 4 min` and both names. With `n: 4` it reads `4 questions`.
  - With `revisit`, a missed predict at `n = 3` gives `/stack/4`, and a missed check gives `/stack/check`. A lesson with no misses is absent.
  - `QuizSummary` contains `6/8 right`, plus the links "Another round" and "Back to the course" (the latter `to="/"`).
  - Page flow (`mount`, then drive it):
    - start, then pick the right option, which stores box 2;
    - picking again on the same question leaves box 2 (Review Focus 3);
    - Enter before picking stores box 1 and shows "Answer shown".
  - Keys on the Start state: dispatching key `1` changes nothing (Review Focus 5).
  - When every loader rejects, the page shows the error line and a "Try again" button.
  - Every literal string in `QuizPage.tsx`'s copy passes `checkText` (follow the pattern in `src/theory/check.test.ts`).
- [ ] **Step 2: Run `npx vitest run src/app/QuizPage.test.tsx`.** Expected: FAIL.
- [ ] **Step 3: Implement `QuizPage`.**
  - Layout: one reading column (`div.prose.check.quiz`), pane-title bars and hairlines as in the check tab.
  - A predict question renders `PredictWell` above the stem.
  - A check question renders exactly as in the check tab.
  - The lesson crumb is `META_BY_ID[id].title` above the stem.
- [ ] **Step 4: Run `npx vitest run src/app src/review`.** Expected: PASS. Then run `npx tsc --noEmit`, which must be clean.
- [ ] **Step 5: Commit** with the message `feat(quiz): quiz page states`.

### Task 6: Route, nav and docs

**Files:**
- Modify: `src/app/App.tsx` (lazy `QuizPage`, route, `SkipLink`)
- Modify: `src/app/TopNav.tsx:17-18` and its CSS (the `≤560px` rule that hides `.tab.soon`)
- Modify: `CLAUDE.md` (a new "Quiz hub" section) and `docs/specs/cycle2-brief.md:3` (the status line: C3 built on branch `c3-quiz-hub`)
- Test: `src/app/skip.test.tsx`, `src/app/QuizPage.test.tsx` (route mount)

**Interfaces:**
- Consumes: Task 5's `QuizPage`.
- In `App.tsx`:
  - `const QuizPage = lazy(() => import("./QuizPage"))`.
  - `<Route path="/quiz" element={<Suspense fallback={<p className="check-wait" aria-busy="true">Loading the quiz…</p>}><QuizPage progress={progress} /></Suspense>} />`, placed before `/:lessonId`.
  - `SkipLink` returns `null` when `parts[0] === "quiz"`.
- In `TopNav`, Quiz becomes `<NavLink to="/quiz" className={({isActive}) => "tab" + (isActive ? " on" : "")}>Quiz</NavLink>`.
  - Learn becomes a `NavLink` to `/` that is `on` unless the path starts with `/quiz`. Use `useLocation` so lesson and guide pages keep Learn marked.
  - Practice is unchanged.

- [ ] **Step 1: Write the failing tests:**
  - Mounting `AppRoutes` in `MemoryRouter initialEntries={["/quiz"]}` resolves to the quiz page (await the lazy import), not a lesson.
  - `SkipLink` at `/quiz` renders nothing.
  - `TopNav` markup has an `<a href="#/quiz">` with the text `Quiz` and no `soon` inside it, and still has the `Practice` span with `soon`.
- [ ] **Step 2: Run `npx vitest run src/app/skip.test.tsx src/app/QuizPage.test.tsx`.** Expected: FAIL.
- [ ] **Step 3: Implement the route, `SkipLink`, `TopNav` and the CSS.** Quiz must stay visible at ≤560px. Then write the CLAUDE.md "Quiz hub" section: storage key, id format, finished rule, intervals, and where the code lives. Update the brief's status line.
- [ ] **Step 4: Run the full suite with `npx vitest run`, then `npx tsc --noEmit`, then `npm run build`.**
  - Expected: all tests pass and the build succeeds.
  - The build output lists a separate `QuizPage` chunk, and the entry chunk does not contain the string `tracepoint-review`.
  - Check that with `grep -l tracepoint-review dist/assets/index-*.js`, which should print nothing.
- [ ] **Step 5: Visual check in the browser.** Use preview_start, with `localStorage` progress seeded for 3 lessons. Look at:
  - empty, start, a predict question before and after answering, a check question, and the summary;
  - light and dark, at desktop and 375px;
  - that Quiz is visible in the top nav at 375px.

  Reset the viewport afterwards.
- [ ] **Step 6: Commit** with the message `feat(quiz): #/quiz route and nav link; docs`. Do not stage `tsconfig.tsbuildinfo`.
