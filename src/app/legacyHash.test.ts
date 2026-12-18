import { describe, expect, it } from "vitest";
import { hashToPath } from "./legacyHash";

describe("hashToPath", () => {
  it("turns an old hash route into its path, query included", () => {
    expect(hashToPath("#/")).toBe("/");
    expect(hashToPath("#/stack/5")).toBe("/stack/5");
    expect(hashToPath("#/guide/graphs")).toBe("/guide/graphs");
    expect(hashToPath("#/stack/3?in=push%201")).toBe("/stack/3?in=push%201");
  });
  it("leaves in-page anchors and an empty hash alone", () => {
    expect(hashToPath("")).toBeNull();
    expect(hashToPath("#step-controls")).toBeNull();
  });
});
