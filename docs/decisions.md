# Decisions

Choices that look odd until you know why. Each entry says what was decided, why, and what would make us revisit it. Add one when you make a call a later reader might undo by mistake.

## 1. Step text lives in the generators

**Status:** accepted, December 2026.

**Decision.** Each lesson's `generate.ts` writes its step titles, sentences, watch notes (`idea`) and `short` names inline, next to the state it builds. There is no separate copy file and no message catalogue.

**Why.**

- The sentence describes the exact values of that run: "5 goes left because 5 < 8". The text and the state come from the same variables, so they cannot disagree. A template file would need the same values passed in and would split one thought across two files.
- Tests already guard the prose where it is made: `checkText` on every question, `short` at 24 characters or fewer and never a bare coordinate, `idea` at 160 or fewer, all over every preset (`lessons.test.ts`).
- The site is English only. Nobody has asked for a translation, and the theory layer's writing rules (`docs/specs/theory-layer.md`) assume English.
- 49 lessons each own their wording. Lifting it out would be a large, risky rewrite with no change a learner can see.

**Cost we accept.** A writer who wants to reword a step edits TypeScript, and copy cannot be reviewed apart from code.

**Revisit when** either is true:

- the site needs a second language, or
- someone who does not write code starts owning lesson copy.

Then move the strings to per-lesson message functions that take the run's values, for example `t.goesLeft(x, node)`, one lesson at a time, behind the existing text tests.

## 2. Reference code is compiled in CI, not executed

**Status:** accepted, December 2026.

**Decision.** `scripts/check-code.mjs` compiles every lesson's Java, Python and C++ (`javac`, Python `compile()`, `g++ -fsyntax-only`) on each pull request. It does not run the code or compare its output with the generator.

**Why.** The code files are excerpts written for reading: most have no `main`, some leave out imports, and one (Kruskal) uses another lesson's class. Running them would need a hand-written harness per lesson per language, 147 harnesses that would drift. Compiling catches what learners hit most, code that does not build, at almost no upkeep. The generator tests already prove the behaviour the trace shows, and the anchor tests prove every highlighted line exists in all three languages.

**Revisit when** a learner reports reference code that compiles but gives a different answer from the trace. Then add a harness for that lesson first (`code/harness.*` beside the excerpt, compared with the default run's `ret`) and grow from there.

## 3. Clean paths, not hash routes

**Status:** accepted, December 2026. Replaced `HashRouter`.

**Decision.** The app uses `BrowserRouter` with paths like `/stack/5`. `vercel.json` rewrites every path except `/assets/` and `/fonts/` to `index.html`, and `app/legacyHash.ts` turns an old `/#/stack/5` link into `/stack/5` before the router starts.

**Why.** Search engines and link previews ignore everything after `#`, so every lesson looked like one page. Old links that were already shared keep working through the redirect.

**Revisit when** the site moves off Vercel: the new host needs the same fallback to `index.html`.
