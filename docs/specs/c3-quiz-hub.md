# C3: Quiz hub — design

Spec parent: `docs/specs/cycle2-brief.md` §4 item 3, §5 "Quiz hub", §6. Where this doc is silent, the brief and CLAUDE.md rule.

## 1. Intent

Cycle 2 makes the learner produce, not just watch. C1 asks "what happens next?" inside a trace; C2 checks a lesson once. Neither brings a question back later, so what was learned fades. The Quiz hub is the course-wide review session: a short, calm run of questions from the lessons the learner has finished, mixed across lessons, where a missed question returns sooner and a known one returns later.

It serves both learners. The beginner gets the hard steps again (Dijkstra's stale skip, a heap sift-down) after they have left the lesson. The developer revising for interviews gets a five-minute mixed drill.

**Success:** a learner who finished several lessons opens Quiz, answers 5–10 mixed questions in a few minutes, sees which lessons to revisit, and on a later visit sees the ones they missed first.

## 2. Goals, non-goals, anti-goals

**Goals**
- `#/quiz` route; the top-nav Quiz tab becomes a real link and loses its `soon` tag. Practice stays disabled.
- A session of 5–10 questions, no timer, interleaved by lesson.
- The pool is C1 predict questions plus C2 check questions, from finished lessons only.
- Predict questions show the lesson's scene at that step; answering glides to the next step (the breakpoint resumes).
- Leitner boxes in localStorage (`tracepoint-review`).
- Empty state, short-pool padding, and a session summary, per the brief §5.

**Non-goals**
- No new question types or hand-written questions. Every question comes from `predictAt` on the default run or from `buildCheck`.
- No custom-input runs in the quiz (default run only, so question ids stay stable).
- No explorer mark, no top-bar counter, no effect on progress rings or on `tracepoint-checks`.
- No backend, no cross-device sync.

**Anti-goals** (from the brief, applied here)
- A dashboard: no charts of boxes, no history list, no streak. The page is a start button, then one question at a time, then a summary.
- Gamified chrome: no points, XP, confetti or red failure states. Scores are quiet counts (`6/8`).
- Nagging: the quiz never pops up elsewhere, and leaving mid-session costs nothing.
- Questions a learner could argue with. Predict questions without their picture would be exactly that, so they are never shown without it.

## 3. Approaches considered

- **A. Build the pool in the browser (chosen).** At session start pick a few finished lessons, load their chunks, run each default run, collect `predictAt` asks and `buildCheck` questions, then schedule. No new data to maintain; a question can never drift from its trace. Costs a short load at session start.
- **B. Pre-built question index.** A literal data file listing each lesson's question ids, guarded by a test like `meta.ts`. Lets the scheduler see every finished lesson without loading chunks, but it is one more file to keep in step whenever a generator or predict rule changes, and C4 adds 8 lessons soon.

The user picked A. Rotating which lessons a session draws from gives B's spread over a few visits.

## 4. Decided

**Question identity.** A question id is `<lessonId>:p:<i>` for the predict ask before the move from default-run step `i` (0-based) to `i + 1`, and `<lessonId>:c:<n>` for the n-th (0-based) item of `buildCheck(lesson)`. Stored ids that no longer resolve (a generator changed) are dropped silently when that lesson is loaded.

**Finished lesson.** The same test as the explorer's closed ring (`doneOf` / `isDone`: furthest step ≥ steps − 1 of the default run in `META_BY_ID`).

**Leitner boxes.** `tracepoint-review` holds `Record<questionId, { box: 1..5; due: number }>` where `due` is a local calendar day number (days since epoch in local time). Intervals by box: 1 → 0 days (due again next session), 2 → 1, 3 → 3, 4 → 7, 5 → 21.
- A right answer moves the question up one box (cap 5) and sets `due = today + interval(newBox)`.
- A wrong answer, or "Show me" on a predict question, moves it to box 1, due today.
- A question never answered has no entry; it is "new".
- The update is saved as each answer is given, so a session left halfway still counts what was answered.
- Loaded with validation and try/catch like `loadChecks`; anything malformed loads as empty. "Show tips again" does not clear it.

**Session building** (pure function, `now` injected for tests):
1. Lessons: from finished lessons, take up to 4: first those with the most due questions (by stored ids), then those with new questions (fewest stored ids for that lesson), then one finished lesson not quizzed for the longest, if room. Ties break by curriculum order.
2. Load those chunks (in parallel). A chunk that fails is skipped; if all fail, show the error state.
3. Candidate questions: due first (lowest box, then oldest due), then new questions (up to 3 per lesson), then, only if the session has fewer than 5, the remaining new questions past that cap, then not-yet-due questions from those lessons (soonest due first). *(Controller's call, from the builder check: without the second pad a learner with one finished lesson could never reach 5.)*
4. Take up to 10, at least 5 when available. Interleave so no two adjacent questions share a lesson when another order allows it. Within a lesson keep predict questions in step order.
5. A session can be shorter than 5 only when the finished lessons hold fewer questions; then it says so on the start screen ("4 questions").

**Page states** (one reading column, pane-title bars and hairlines like the check tab and guides):
- **Empty:** no finished lesson. One line saying the quiz draws on finished lessons, and a primary link to the first unfinished lesson in curriculum order (its trace).
- **Start:** title `Quiz`, one line ("N questions from L lessons · about M min", M = ceil(N × 0.4)), the lesson names it draws on, a primary Start button. No settings.
- **Loading:** after Start, while chunks load; `aria-busy`, the frame stays.
- **Question:** progress line `Question 2 of 8`, the lesson name as a small crumb, then:
  - *Check question:* exactly as the check tab shows it.
  - *Predict question:* a `--surface-2` well with the lesson's scene at step `i` (drawn like the theory Walkthrough: `SceneFit` plus the lesson's `Scene`, no lens), the step's stop name and its sentence above the question, then the options. After answering, the camera glides to step `i + 1`, its stop name and sentence appear, and the result block shows. "Show me" (Enter before answering) reveals as a miss.
  - Options are full-width buttons; keys 1–4 pick, Enter goes on; focus moves to the question when it opens and to the result after answering; one live region announces the result. Feedback uses word plus icon, never colour alone, and a wrong pick takes `--wrong-chip`, as in the check tab.
- **Summary:** score `6/8 right`, then "Revisit" listing each lesson with a miss, linking to its trace at the step where the question was asked (`#/<id>/<i + 1>`, 1-based, for a missed predict) or check tab (for a missed check question), and the per-question list like the check tab's summary. Two buttons: "Another round" (builds a new session) and "Back to the course".
- **Error:** a chunk load failure for every lesson: one line and a retry button.

**Code layout** (builder may rename, not restructure):
- `src/review/leitner.ts` — storage load/save, `today()`, `grade(entry, right, today)`.
- `src/review/session.ts` — pure `pickLessons(...)`, `poolFor(lesson)` (ids plus question data), `buildSession(...)`.
- `src/app/QuizPage.tsx` — lazy chunk, route `/quiz` placed before `/:lessonId`.
- Shared option list, result block and key handling are lifted out of `CheckView` so both use one implementation.
- TopNav: Quiz becomes a `NavLink`; `soon` removed for Quiz only. It shows at every width, including 560px and below (only the disabled Practice tab stays hidden there).
- "Another round" right after a session may bring back questions just missed (box 1 is due today). That is intended: a miss comes back soon.
- Document title `Quiz · Tracepoint`; the page focuses its h1 on open.

## 5. Constraints

All CLAUDE.md design rules: JetBrains Mono only, tokens only (no raw colours outside `tokens.css`), no `!important`, nothing under 11px, 44px targets on coarse pointers, 4.5:1 contrast, reduced motion respected (the camera glide becomes a cut). Strict TS. Tests use `src/test/hookHarness` and `renderToStaticMarkup`; Testing Library is not installed. Lesson code stays out of the entry bundle: the quiz loads chunks through `load.tsx`. Every string shown passes `checkText` already (it comes from predict and check), and the quiz's own copy must too.

## 6. Left to the builder

- Exact visual spacing of the predict well on desktop vs phone (the well sits above the question on every width; on phones it is 240px tall like the stage).
- Whether the shared option list becomes one component or a hook plus markup.
- Test layout, as long as the scheduler, the Leitner grading, the id round-trip and each page state have tests.
