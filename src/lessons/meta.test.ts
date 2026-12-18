// @ts-expect-error the project has no node typings; vitest runs in node
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LESSONS } from ".";
import { DEFAULT_LESSON, LESSON_META, META_BY_ID } from "./meta";

const META_FILE = "src/lessons/meta.ts";

function defaultSteps(id: string): number {
  const l = LESSONS.find((x) => x.id === id)!;
  const r = l.parse(l.defaultText);
  return r.ok ? l.generate(r.input).length : 1;
}

/** The LESSON_META rows as they should read, from the real lessons. */
function metaRows(): string {
  return LESSONS.map((l) => `  { id: ${JSON.stringify(l.id)}, title: ${JSON.stringify(l.title)}, section: ${JSON.stringify(l.section)}, steps: ${defaultSteps(l.id)} },`).join("\n");
}

/** `npm run meta` runs this file in the update-meta mode: it rewrites the rows in meta.ts instead of failing on them. */
if (import.meta.env.MODE === "update-meta") {
  const src = readFileSync(META_FILE, "utf8");
  const next = src.replace(/(export const LESSON_META: LessonMeta\[\] = \[\r?\n)[\s\S]*?(\r?\n\];)/, (_m: string, a: string, b: string) => a + metaRows() + b);
  if (next !== src) writeFileSync(META_FILE, next);
}

describe("lesson meta", () => {
  it("matches the eager registry: ids in order, titles, sections, default-run lengths (fix with npm run meta)", () => {
    expect(LESSON_META.map((m) => m.id)).toEqual(LESSONS.map((l) => l.id));
    for (const l of LESSONS) {
      const m = META_BY_ID[l.id];
      expect([m.title, m.section]).toEqual([l.title, l.section]);
      expect(m.steps, `${l.id}: run npm run meta to refresh meta.ts`).toBe(defaultSteps(l.id));
    }
    expect(DEFAULT_LESSON).toBe(LESSONS[0].id);
  });

  it("app code never imports the eager registry", () => {
    const files = import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.*", "!/src/test/**"], { query: "?raw", import: "default", eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(50);
    const bad = Object.entries(files).filter(([, text]) => /from\s+["'](\.\.?\/)+lessons(\/index)?["']/.test(text)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
