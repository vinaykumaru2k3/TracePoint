// @ts-expect-error the project has no node typings; vitest runs in node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrateStorage, STORAGE_KEYS, STORAGE_VERSION, storedVersion, VERSION_KEY, type KeyStore } from "./storage";

function mapStore(init: Record<string, string> = {}): KeyStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe("migrateStorage", () => {
  it("stamps an unversioned store with the current version and keeps its data", () => {
    const s = mapStore({ "tracepoint-progress": '{"stack":3}' });
    expect(migrateStorage(s)).toBe(STORAGE_VERSION);
    expect(s.getItem(VERSION_KEY)).toBe(String(STORAGE_VERSION));
    expect(s.getItem("tracepoint-progress")).toBe('{"stack":3}');
  });

  it("runs each pending migration once, in order", () => {
    const s = mapStore({ [VERSION_KEY]: "1", a: "x" });
    const seen: number[] = [];
    const migrations = {
      1: () => { seen.push(1); },
      2: (st: KeyStore) => { seen.push(2); st.setItem("a", st.getItem("a") + "2"); },
      3: (st: KeyStore) => { seen.push(3); st.setItem("a", st.getItem("a") + "3"); },
    };
    expect(migrateStorage(s, migrations, 3)).toBe(3);
    expect(seen).toEqual([2, 3]);
    expect(s.getItem("a")).toBe("x23");
    expect(migrateStorage(s, migrations, 3)).toBe(3);
    expect(seen).toEqual([2, 3]);
  });

  it("leaves data from a newer build alone", () => {
    const s = mapStore({ [VERSION_KEY]: "9", a: "new" });
    expect(migrateStorage(s)).toBe(9);
    expect(s.getItem("a")).toBe("new");
  });

  it("stops at a failing migration without stamping it, so it retries next visit", () => {
    const s = mapStore();
    const migrations = { 1: () => {}, 2: () => { throw new Error("boom"); } };
    expect(migrateStorage(s, migrations, 2)).toBe(1);
    expect(storedVersion(s)).toBe(1);
  });

  it("reads a garbled version as 0 and survives unreachable storage", () => {
    expect(storedVersion(mapStore({ [VERSION_KEY]: "abc" }))).toBe(0);
    expect(migrateStorage(null)).toBe(0);
    const throwing: KeyStore = { getItem: () => { throw new Error("denied"); }, setItem: () => {}, removeItem: () => {} };
    expect(() => migrateStorage(throwing)).not.toThrow();
  });

  it("has a migration for every version up to the current one", async () => {
    const { MIGRATIONS } = await import("./storage");
    for (let v = 1; v <= STORAGE_VERSION; v++) expect(typeof MIGRATIONS[v]).toBe("function");
  });
});

describe("STORAGE_KEYS", () => {
  function sources(dir: string): string[] {
    return (readdirSync(dir) as string[]).flatMap((name: string) => {
      const p = `${dir}/${name}`;
      if (statSync(p).isDirectory()) return sources(p);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
    });
  }

  it("lists every storage key the source code uses", () => {
    const listed = new Set<string>([...STORAGE_KEYS, VERSION_KEY]);
    const used = new Set<string>();
    for (const file of sources("src")) {
      for (const m of readFileSync(file, "utf8").matchAll(/["'`](tracepoint-[a-z-]+)["'`]/g)) used.add(m[1]);
    }
    used.delete("tracepoint-flag"); // the same-tab flag event, not a key
    expect([...used].filter((k) => !listed.has(k))).toEqual([]);
  });
});
