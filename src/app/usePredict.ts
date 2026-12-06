import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { predictAt } from "../engine/ask";
import type { Ask, Lesson, Step } from "../engine/types";
import { PREDICT_KEY, PREDICT_OFFERED_KEY, useStoredFlag } from "../hooks/useStoredFlag";

/** What the learner chose for one question: an option index, or null for "Show me". */
export type PredictPick = { pick: number | null };

export interface PredictApi {
  on: boolean; setOn(v: boolean): void; toggle(): void;
  /** True once the offer is settled: answered, or shown on an earlier visit. */
  offered: boolean;
  /** The offer was answered: it leaves now. */
  markOffered(): void;
  /** The offer is on screen: it counts as made, so it stays for this visit and is not shown on the next one. */
  offerShown(): void;
  /** The question for the move i → i+1; null when predict is off or there is none. */
  askAt(i: number): Ask | null;
  /** askAt(i) while it is still unanswered. */
  open(i: number): Ask | null;
  picked(i: number): PredictPick | undefined;
  /** Records the first answer for i; later calls are ignored. */
  answer(i: number, pick: number | null): void;
  /** While a question is open at idx, every step after it is hidden. */
  hidden(j: number, idx: number): boolean;
}

type Answers = { key: string; map: Map<number, PredictPick> };

export function usePredict<S>(lesson: Pick<Lesson<unknown, S>, "predict">, steps: Step<S>[], runKey: string): PredictApi {
  const [on, setOn] = useStoredFlag(PREDICT_KEY, false);
  const [offeredFlag, setOffered] = useStoredFlag(PREDICT_OFFERED_KEY, false);
  // Held while the offer is on screen in this visit (this hook's mount), so writing the flag does not pull it away.
  const [held, setHeld] = useState(false);
  const offered = offeredFlag && !held;
  // Answers belong to one run: they carry the run key and read as empty once it changes.
  const [stored, setStored] = useState<Answers>(() => ({ key: runKey, map: new Map() }));
  const answers = stored.key === runKey ? stored.map : EMPTY;
  // Drop the old run's answers for good, so returning to an earlier key (Back/Forward) does not revive them.
  useEffect(() => { if (stored.key !== runKey) setStored({ key: runKey, map: new Map() }); }, [stored.key, runKey]);

  const cache = useMemo(() => new Map<number, Ask | null>(), [lesson, steps]);
  const askAt = useCallback((i: number): Ask | null => {
    if (!on) return null;
    if (!cache.has(i)) cache.set(i, predictAt(lesson, steps, i));
    return cache.get(i) ?? null;
  }, [on, cache, lesson, steps]);

  const picked = useCallback((i: number) => answers.get(i), [answers]);
  const open = useCallback((i: number) => (answers.has(i) ? null : askAt(i)), [answers, askAt]);
  const answer = useCallback((i: number, pick: number | null) => {
    setStored((prev) => {
      const map = prev.key === runKey ? prev.map : new Map<number, PredictPick>();
      if (map.has(i)) return prev;
      return { key: runKey, map: new Map(map).set(i, { pick }) };
    });
  }, [runKey]);
  const hidden = useCallback((j: number, idx: number) => open(idx) !== null && j > idx, [open]);

  const onRef = useRef(on);
  onRef.current = on;
  const toggle = useCallback(() => setOn(!onRef.current), [setOn]);
  const markOffered = useCallback(() => { setHeld(false); setOffered(true); }, [setOffered]);
  const offerShown = useCallback(() => { if (!held) { setHeld(true); setOffered(true); } }, [held, setOffered]);

  return {
    on, setOn, toggle,
    offered, markOffered, offerShown,
    askAt, open, picked, answer, hidden,
  };
}

const EMPTY: Map<number, PredictPick> = new Map();
