# Cycle 2 brief: from watching to producing

Status: C1 built (predict mode, branch `c1-predict-mode`); C2 built (lesson check, branch `c2-lesson-check`, merged in PR #30); C3 designed, not built; C4 not started. Each milestone below gets its own plan in `docs/plans/` and one branch and PR, as in cycle 1.

## 1. Job and audience

Cycle 2 has the same two learners as cycle 1, and both still matter equally:
- **The beginner** meets DSA for the first time.
- **The developer** is revising for interviews.

Cycle 1 made Tracepoint a very good thing to *watch and read*, but nothing asks the learner to produce anything. PRODUCT.md's success measure, "a learner can predict what the next step will do", is never actually tested.

Cycle 2 closes that loop:
- predict, then recall;
- write the line;
- recognise the pattern in an unseen prompt.

The modes:
- Lesson pages stay **Operate**.
- The Quiz and Practice hubs are **Operate** surfaces: a short task loop, not a dashboard.

## 2. Outcome and proof

- **Success:** a learner who answers a lesson's predictions and its check can explain the step that was hard (Dijkstra's stale skip, the DP fill order, a heap sift-down) and can say which pattern an unseen prompt needs.
- **Truth rule:** every question's answer comes from the lesson's own generator or its written content (costs, pitfalls, use/avoid, learn items). Nothing is hand-asserted that the trace could contradict. The diagram never lies, and neither does the answer key.
- **Data on hand:**
  - `StepKind` was designed for prediction.
  - `generate` already produces the next state.
  - Each theory has `ops` costs, `pitfalls` with a `~~wrong form~~`, `useWhen`/`avoidWhen`, and `learn` items.
  - Each lesson accepts a custom `?in=` input.
  - No user metrics exist; do not invent any.

## 3. Selected direction

Stay inside the existing world: the debugger look in warm graphite, JetBrains Mono, hairlines, colour only for state. DESIGN.md is still missing, so CLAUDE.md's design rules are the authority. Nothing here is a redesign.

**Tone: calm and debugger-like** (user's choice):
- no timers, streaks, points, XP, badges or confetti;
- scores are quiet counts (`3/5`) and marks like the existing progress rings;
- every wrong answer explains itself in the lesson's own words.

**Interaction thesis:** a question is a *breakpoint*. The run pauses at a decision step, asks, and then resumes and shows the answer. Hubs are review sessions with a fixed small length, not feeds.

## 4. Scope and milestones (in build order)

1. **C1: Predict mode.**
   - At decision steps (kinds `check`, `move`, `found`, and the DP write/graph relax equivalents), the trace pauses before revealing the next step.
   - It asks a question with 2–4 options, built from the next step's real state: "Which half is dropped?", "Does D's distance change?", "What goes in dp[2][3]?".
   - While the question is unanswered, the next step's title, the stop name on Next and the scrubber's preview of future steps stay hidden.
   - Answering reveals the next step with its usual text. A wrong pick also gets one line on why.
   - **On/off:** off by default. After step 3 on a learner's first trace visit, one quiet offer turns it on; the choice is remembered. Key P and a stage-control toggle also switch it.
   - **Coverage:** all 49 lessons, with question templates per scene kit (sortkit, graphkit, dpkit, treekit, row/list lessons), and at least two predictions in every default run. Custom inputs get predictions too, since they come from the generator.
2. **C2: Lesson check.**
   - The lesson tabs become `theory · trace · check`.
   - The check has 3–5 questions generated from the lesson's data:
     - cost questions from `ops`;
     - spot-the-bug, using the pitfall's wrong form as a distractor;
     - pick-the-structure from use/avoid;
     - one recall question from a `learn` item.
   - The score is stored per lesson. The explorer shows it only as a quiet secondary mark; the progress ring keeps meaning steps reached.
3. **C3: Quiz hub** (`#/quiz`, the top-nav Quiz tab).
   - Interleaved review over the lessons the learner has finished: 5–10 questions per session, no timer.
   - Spaced review uses Leitner boxes in localStorage: a missed question comes back sooner, and a few older questions resurface on each visit.
   - The question pool is the same one C1 and C2 use.
4. **C4: Interview-pattern lessons.** There are 8 new lessons. Each fits an existing section and reuses an existing scene kit, and each ships with theory, predictions and a check from the start:

   | Lesson | Section |
   |---|---|
   | Variable-size sliding window | 01 |
   | Monotonic stack (next greater / daily temperatures) | 02 |
   | Reverse a linked list | 02 |
   | Binary search on bounds and on the answer | 05 |
   | Permutations / combination sum | 04 |
   | Grid BFS / islands | 08 |
   | House robber / LIS | 09 |
   | Merge intervals plus meeting rooms with a heap | 10 |

   After C4 the course has 57 lessons, and `meta.ts`, the guides and `curriculum.ts` must be updated.
5. **C5: Fill the line.**
   - In the check tab, one anchored line of the lesson's code is blanked. Examples: `lo = mid + 1`; `seen[x] = i` before or after the check; `<=` in merge.
   - The learner picks a version. The trace then **replays with their choice** and shows the consequence: a loop with no progress is stopped with a "no progress" step, a pair matches itself, or the order becomes unstable.
   - This needs wrong-variant generators in all three languages. Start with about 12 lessons where a one-line slip has a visible consequence.
6. **C6: Practice hub** (`#/practice`, the top-nav Practice tab).
   - About 30 problems, written as data, each mapped to a lesson id and an input.
   - **Flow:** read the prompt (the technique is never named), pick the pattern (2–4 options), pick the key invariant or line, then **Trace it**, which opens the matching lesson on that input.
   - There is no code runner and no backend (user's choice).
   - Progress is stored per problem. It comes last because it draws on the full lesson set, C4 included.

**Untouched:**
- the scene and camera system;
- the scrubber's design;
- the theory layer's writing rules, which also apply to every question and explanation;
- the three-language code card.

**Anti-goals** (a result that feels wrong even if polished):
- Prediction that nags: it re-offers itself, interrupts a revision session, or blocks progress with no "Show me" way out.
- Questions whose answer a learner could argue with, or that the trace would contradict.
- Gamified chrome: counters in the top bar, red failure states, celebration.
- A hub that feels like a dashboard rather than a short session.

## 5. States and ranges

- **Predict:**
  - States: offered, on, off, answered right, answered wrong, skipped ("Show me").
  - A lesson whose default run has no decision step does not exist; C1's tests require at least two.
  - A step can be answered once. Going back and forward again shows the answer already revealed.
  - While a question is open, autoplay pauses at it.
- **Lesson check:**
  - Before you start, the tab shows question count and time (about 2 min).
  - The answering states: in progress, all answered, and retake.
  - Questions are 3–5 per lesson. Options are 2–4 each and at most about 60 characters, so they fit a phone.
- **Quiz hub:**
  - Empty state: nothing finished yet. It names the first unfinished lesson and links to it.
  - Short pool: fewer than 5 questions are due, so it pads with not-yet-due questions from finished lessons.
  - A session summary shows the score and which lessons to revisit.
- **Practice hub:**
  - 30 problems at launch, filterable by section and by pattern only *after* solving (filtering by pattern first would give the answer away).
  - The states: not tried, recognised, traced.
- **Storage:** all in localStorage with try/catch, as with every existing flag.
  - New keys: `tracepoint-predict`, `tracepoint-predict-offered`, `tracepoint-checks`, `tracepoint-review` (Leitner boxes), `tracepoint-practice`.
  - "Show tips again" also clears `-predict-offered`.

## 6. Interaction and layout

- **Predict on the stage.** The question sits in the TRACE pane where the next-step text will appear, as a `watch`-like block with its options as buttons. The stage itself does not change, so the picture stays visible while the learner thinks.
  - Keys: 1–4 answer, and Enter or Next means "Show me".
  - On a phone the question goes above the step bar, so the sentence and the options are on the first screen together, as at 560px today.
  - The scrubber still scrubs. Jumping past an open question leaves it unanswered; it is not counted as wrong.
- **Feedback.** A right answer gets the `--done` check and the reveal. A wrong answer marks the pick with a quiet `--wrong-chip`, shows the right option and its reason, then reveals.
  - Feedback is never shown by colour alone: there is always a word and an icon.
  - The live region announces the result.
- **Check tab and hubs.** One question at a time in the reading column, with options as a vertical list of full-width buttons and a progress line (`Question 2 of 5`). The pane-title bars and hairlines follow the theory and guide pages.
- **Top nav.** Practice and Quiz lose their `soon` tags as C6 and C3 ship. Until then they stay disabled, as they are today.
- **Accessibility:**
  - Option groups are a `radiogroup` with a submit, or buttons with `aria-describedby` pointing at the question.
  - Focus moves to the question when it opens and to the reveal after answering.
  - 44px targets on coarse pointers, 4.5:1 contrast, nothing under 11px, and reduced motion respected.

## 7. Constraints and open decisions

**Constraints:**
- React 18 + Vite + strict TS, no backend, deploy on Vercel.
- Lessons load lazily, so question templates live in each lesson's chunk or its kit, never in the entry bundle.
- Every question string passes `checkText`.

**Testing:**
- `lessons.test.ts` grows checks on every preset: at least two predictions per default run, each answer index valid, the answer derived from the next step, and option lengths within limits.

**Decided here (the builder must not reinvent these):**
- predict is off by default and offered once;
- hubs are course-wide and lesson checks sit per lesson;
- Practice never runs code;
- calm tone only.

**Settled in C1: the exact decision-step selection per kit.** Each lesson's `predict` asks before the move `i → i+1` only, never before the problem step or into the recap, and `spaced(steps, i, gap, …)` keeps at least `gap` moves between questions. The truth is read from `steps[i + 1]`.

| Kit / lessons | Asks before | Question | Gap |
|---|---|---|---|
| sortkit: bubble, insertion, quick | a `check` (compare) | "Do x and y swap?" / "Does x shift right?" / "Does x join the left part?" Yes/No; quick also "Which index does the pivot land at?" | 3 |
| sortkit: selection, merge, counting | a `check` that moves the minimum, or a value placed (`placedAsk`) | "Does the minimum change?" and which value is placed next | 3 |
| dpkit: fibonacci, climbing-stairs, coin-change, knapsack, lcs, edit-distance | a cell write (`cellAsk`: the one cell that changes) | "What goes in this cell?"; fibonacci also "fib(k) was called. What happens next?" (base case, memo hit or a call); coin-change also "Does dp[a] drop?" and the traceback coin | 3 (fib, stairs, coins), 4 (2D tables) |
| dpkit: bit-manipulation, greedy-intervals | the result write / a take-or-skip `check` | "What is a op b?", "Is n a power of two?" / "Is this interval taken?" | 2 |
| graphkit: bfs, dfs, topological-sort | a dequeue or visit; a neighbour `check` | "Which node leaves the queue / is placed next?", "Is x new to the search?" | 4 |
| graphkit: dijkstra, kruskal-and-prim | a relax `check`/`add`; an edge test | "Does dist[x] drop?", "Is edge u-v kept?", "Which node does Prim add next?" | 4 |
| graphkit: union-find, representations | after the two finds; an `add` or list read | "Are a and b connected?", "What does union do?" / "What is v's list after it?", "Which node is entry k?" | 3 |
| treekit: bst, avl-rotations, tree-traversals, trie, autocomplete, segment-tree | a descent `check`, a leaf `add`, a write, a letter walk, a query node | "Which way does it go?", "What fix does the tree need?", "Which node is written next?", "Does the node have child c?", "How many new nodes?", "What happens at this node?" | 3 to 4 |
| treekit: binary-heap, heap-sort | a sift `check` | "Does v swap up / down?" Yes/No | 3 |
| hashkit: hash-table-chaining, open-addressing | the op that hashes its key (`homeAsk`) | "Which bucket / slot does k start at?" | 3 |
| askkit row/list lessons: arrays, strings, two-pointers, sliding-window, prefix-sums, big-o, linear and binary search, stack, queue, deque, linked lists, fast-and-slow, two-sum, call-stack, backtracking, n-queens | the lesson's one decision kind (`check`, `move`, `remove`, `peek`, `found`) | one template each: "Which half is kept?", "Which value comes back?", "Which pointer is written next?", "Do they meet?", "Is that square safe?" and so on | 1 (binary search) to 4 |

**Open, to settle in each milestone's plan:**
- which 12 lessons get fill-the-line first;
- the 30 practice problems and their wording;
- whether a check score appears in the explorer at all, or only on the lesson head.
