/**
 * The saved-data schema. Every localStorage key the app writes is listed here, and the stored
 * version says which shape the data has, so a later format change can migrate old data instead of
 * dropping a learner's progress.
 *
 * To change the shape of a key: bump STORAGE_VERSION and add MIGRATIONS[newVersion], a function
 * that rewrites the old data in place. Migrations run in order, once, before the app renders.
 */

/** Every key the app reads or writes. `storage.test.ts` fails if source code uses a key not listed here. */
export const STORAGE_KEYS = [
  "tracepoint-progress",
  "tracepoint-checks",
  "tracepoint-lang",
  "tracepoint-theme",
  "tracepoint-explorer",
  "tracepoint-whole",
  "tracepoint-memory",
  "tracepoint-run-open",
  "tracepoint-tip-seen",
  "tracepoint-intro-hidden",
  "tracepoint-keys-seen",
  "tracepoint-predict",
  "tracepoint-predict-offered",
] as const;

export const VERSION_KEY = "tracepoint-version";

/** Version 1 is the shape the data had before versioning (an unversioned store counts as 0). */
export const STORAGE_VERSION = 1;

/** The part of `Storage` a migration needs, so tests can pass a plain map. */
export interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** MIGRATIONS[v] turns version v - 1 data into version v. Version 1 changed nothing: it only stamps the version. */
export const MIGRATIONS: Record<number, (store: KeyStore) => void> = {
  1: () => {},
};

/** Read the stored version: 0 when unset, NaN-safe. */
export function storedVersion(store: KeyStore): number {
  const n = Number(store.getItem(VERSION_KEY) ?? "0");
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

/**
 * Bring saved data up to STORAGE_VERSION. Data written by a newer build (a rollback) is left alone,
 * since this build cannot know its shape. A migration that throws stops the run without stamping its
 * version, so it is retried on the next visit. Storage that cannot be reached (private mode) is skipped.
 */
export function migrateStorage(store: KeyStore | null = defaultStore(), migrations = MIGRATIONS, target = STORAGE_VERSION): number {
  if (!store) return 0;
  let v = 0;
  try {
    v = storedVersion(store);
    while (v < target) {
      const step = migrations[v + 1];
      if (!step) throw new Error(`No storage migration to version ${v + 1}`);
      step(store);
      store.setItem(VERSION_KEY, String(v + 1));
      v += 1;
    }
  } catch { /* stop here: the version stays at the last step that finished */ }
  return v;
}

function defaultStore(): KeyStore | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}
