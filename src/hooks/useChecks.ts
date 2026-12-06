import { useCallback, useState } from "react";

export const CHECKS_KEY = "tracepoint-checks";

export interface Score { right: number; total: number }
export type Checks = Record<string, Score>;

const valid = (v: unknown): v is Score => {
  if (!v || typeof v !== "object") return false;
  const { right, total } = v as Record<string, unknown>;
  return Number.isInteger(right) && Number.isInteger(total)
    && (total as number) >= 1 && (total as number) <= 5 && (right as number) >= 0 && (right as number) <= (total as number);
};

/** The last score per lesson; anything malformed is dropped. */
export function loadChecks(): Checks {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(CHECKS_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => valid(v))) as Checks;
  } catch { return {}; }
}

/** Latest lesson-check score per lesson, saved per viewer. */
export function useChecks(): [Checks, (id: string, s: Score) => void] {
  const [checks, setChecks] = useState<Checks>(loadChecks);
  const save = useCallback((id: string, s: Score) => {
    setChecks((c) => {
      const next = { ...c, [id]: s };
      try { localStorage.setItem(CHECKS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);
  return [checks, save];
}
