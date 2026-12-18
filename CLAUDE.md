# Tracepoint

Interactive, step-through lessons for learning data structures and algorithms, styled like a debugger. The name comes from the debugger tracepoint: a spot where you record what happened. Here the learner records every operation, one step at a time.

## Current state (cycle 2: C1 predict mode and C2 lesson check built)

React 18 + Vite 5 + TypeScript (strict), react-router-dom 6 `BrowserRouter` (clean paths like `/stack/5`; `vercel.json` rewrites app paths to `index.html`, and `app/legacyHash.ts` turns an old `/#/stack/5` link into `/stack/5` before the router starts), Vitest. Fonts: JetBrains Mono for everything except reading prose (`--font`, with `--mono` pointing at it); guide and theory prose uses Source Serif 4 (`--read`, `public/fonts/source-serif-4-*.woff2`, not preloaded; see docs/design-rules.md). JetBrains Mono is self-hosted: `public/fonts/jetbrains-mono-latin-wght.woff2` (latin subset, variable weight, from the `@fontsource-variable/jetbrains-mono` devDependency; licence in `public/fonts/OFL.txt`), declared by `@font-face` at the top of `tokens.css` with `font-display: swap` and preloaded in `index.html` (`crossorigin`; the URL must match in both). The greek and latin-ext faces (`jetbrains-mono-greek-wght.woff2`, `jetbrains-mono-latin-ext-wght.woff2`) are not preloaded: `unicode-range` loads them on demand, and only the latin face is preloaded. `body` sets `font-size-adjust: from-font` so fallback text keeps the same size during the swap. No Google Fonts requests. Head and headers: `index.html` has the favicon (`public/favicon.svg`, the ember dot), `public/manifest.webmanifest`, two `theme-color` metas and a `noscript` line; `useTheme` keeps the metas in step with the resolved theme (`themeMetaColors`). `vercel.json` sets the security headers (strict CSP with no third-party origins, nosniff, DENY, COOP, Permissions-Policy; HSTS is left to Vercel) and `vite preview` serves the same headers, the dev server does not. `head.test.ts` guards them. Commands: `npm run dev`, `npm run typecheck`, `npm test`, `npm run build` (typecheck + vite build, output `dist/`, Vercel-ready), `npm run meta` (rewrites the step counts in `lessons/meta.ts`), `npm run check:code` (compiles every lesson's Java, Python and C++).

Lessons done (M0–M5): all 10 sections, 49 lessons. Foundations: big-o-by-counting, arrays, strings, two-pointers, sliding-window, prefix-sums. Linear: stack, queue, deque, singly/doubly linked list, fast-and-slow-pointers. Hashing: hash-table-chaining, open-addressing, frequency-map-and-two-sum. Recursion: call-stack, backtracking, n-queens. Searching and sorting: linear-search, binary-search, bubble-sort, selection-sort, insertion-sort, merge-sort, quick-sort, counting-sort. Trees: tree-traversals, bst, avl-rotations, binary-heap, heap-sort. Tries: trie, autocomplete. Graphs: representations, bfs, dfs, topological-sort, dijkstra, union-find, kruskal-and-prim. Dynamic programming: fibonacci, climbing-stairs, coin-change, knapsack, lcs, edit-distance. Advanced: bit-manipulation, greedy-intervals, segment-tree. Every lesson in the curriculum (`src/curriculum.ts`) is live. `COURSE` there is the `DSA` root of the explorer tree, and `folderName()` makes folder names like `01-foundations/`.

The theory layer is in too: ten folder guides (one per section) and a theory tab for all 49 lessons.

Cycle 2: C1 predict mode is built (every lesson asks "what happens next?" before some moves; see Predict mode below). C2 lesson check is built and merged (PR #30): a check tab at `/:lessonId/check` (`app/CheckView.tsx`, questions from `check/build.ts`, results in `tracepoint-checks` via `useChecks`). C3 quiz hub is designed (`docs/specs/c3-quiz-hub.md`, plan in `docs/plans/`) but not built.

Roadmap: M0 platform → M1 … M5 DP/advanced (done), one branch and PR each. Cycle 2: C1 predict-the-next-step (built), C2 lesson check (built), C3 quiz hub (planned), then worked case studies per lesson.


## Where the details live

- [docs/architecture.md](docs/architecture.md): the layout of `src/`, how a lesson works, the theory layer, adding a lesson, predict mode and the lesson check.
- [docs/design-rules.md](docs/design-rules.md): the look, type, layout, scenes, colour, themes and accessibility rules.
- [docs/decisions.md](docs/decisions.md): decisions that look odd until you know why (step text lives in generators, and others).
- `docs/specs/` and `docs/plans/`: specs and plans per cycle. `docs/reviews/`: past reviews.

Read the matching doc before you change that area, and update it in the same change.

## Engineering rules

- **Storage.** Every localStorage key is `tracepoint-*` and is listed in `STORAGE_KEYS` in `hooks/storage.ts` (`storage.test.ts` scans `src` and fails on an unlisted key). `migrateStorage()` runs in `main.tsx` before the theme is applied. To change the shape of stored data, bump `STORAGE_VERSION` and add the step to `MIGRATIONS`; a step runs once, and data from a newer build is left alone.
- **Lesson meta.** `lessons/meta.ts` holds literal step counts so the app need not load every lesson. After changing a generator's default run, run `npm run meta`; `meta.test.ts` fails until the counts match.
- **Anchors.** Every `@a` tag in a lesson's code must be used by some step of the default run, a preset, or an input in `COVERAGE` in `lessons.test.ts`. Delete a dead tag instead of leaving it.
- **Reference code.** CI (`.github/workflows/ci.yml`) compiles all 147 code files with `scripts/check-code.mjs --strict`. The files are excerpts: the check adds `import java.util.*;` or `<bits/stdc++.h>`, and `DEPENDS` there lists lessons that build on another lesson's class.
- **Tests.** Unit tests sit beside the code. Behaviour tests are `*.dom.test.tsx`: they start with `// @vitest-environment jsdom`, render the real `App` in a `MemoryRouter` with Testing Library, and import `src/test/dom.ts` for the browser APIs jsdom lacks (dialog, matchMedia, scrolling, `getBBox`). Prefer a behaviour test for anything a learner does.
- **Theme tokens.** A colour token is one `light-dark(light, dark)` value in `tokens.css`; never add a second dark block. `useTheme` resolves the pair for the `theme-color` meta (`resolveLightDark`).
- **Routing.** Paths, not hashes: link with `/lesson/step`. A new top-level static folder in `public/` must be added to the exclusion in the `vercel.json` rewrite.
