import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { buildCheck, type CheckQ } from "../check/build";
import { Icon, Kbd } from "../design/ui";
import type { AnyLesson } from "../engine/types";
import type { Score } from "../hooks/useChecks";
import { linkLabel, parseInline, Rich } from "../theory/inline";
import type { Inline } from "../theory/types";

/** Inline markup as the words it shows: code without backticks, struck text without tildes, links as their label. */
export function plain(text: Inline): string {
  return parseInline(text).map((k) => (k.t === "link" ? linkLabel(k) : k.t === "strike" ? plain(k.v) : k.v)).join("");
}

const stop = (s: string) => (/[.?!:]$/.test(s) ? s : `${s}.`);

/** The result in words, for the live region: the verdict, the answer when the pick missed, and the why. */
export function resultLine(q: CheckQ, pick: number): string {
  const why = stop(plain(q.why));
  return pick === q.answer ? `Right. ${why}` : `Not quite. The answer is ${stop(plain(q.options[q.answer]))} ${why}`;
}

/** Targets where Enter belongs to the control itself. */
const INTERACTIVE = "button, a, input, summary, select, textarea, [contenteditable], [role='button'], [role='link'], [role='tab']";

interface Keys { pick?(n: number): void; next?(): void }
type KeyLike = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "defaultPrevented" | "preventDefault"> & { target: unknown };
type Target = { matches?(s: string): boolean; closest?(s: string): unknown; isContentEditable?: boolean };

/** 1 to 4 answer the open question, Enter goes on from a result (not on a control, where Enter presses it).
 *  Ignored while typing, with a modifier held, or inside a dialog. */
export function checkKey(e: KeyLike, k: Keys) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
  const t = (e.target ?? null) as Target | null;
  if (t?.matches?.("input, textarea, select, [contenteditable]") || t?.isContentEditable) return;
  if (t?.closest?.("dialog, [popover]")) return;
  if (k.pick && e.key.length === 1 && e.key >= "1" && e.key <= "4") { k.pick(Number(e.key) - 1); e.preventDefault(); }
  else if (k.next && e.key === "Enter" && !t?.closest?.(INTERACTIVE)) { k.next(); e.preventDefault(); }
}

/** Binds the check keys on the document while `keys` has any; reads the latest keys through a ref. */
function useCheckKeys(keys: Keys) {
  const ref = useRef(keys);
  ref.current = keys;
  useEffect(() => {
    const on = (e: KeyboardEvent) => checkKey(e, ref.current);
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);
}

/** Before the start: how long it is, the last score if any, and Start (Retake once there is a score). */
export function CheckStart({ n, last, onStart }: { n: number; last?: Score; onStart(): void }) {
  return (
    <section className="gpart check-start" aria-labelledby="check-h">
      <h2 className="pane-title-label" id="check-h">Lesson check</h2>
      <p className="lead">{n} questions · about 2 min</p>
      <p className="check-note">One question at a time. Each answer comes with the reason, in the lesson's own words.</p>
      {last && <p className="check-last">Last time {last.right}/{last.total}</p>}
      <div className="check-nav">
        <button type="button" className="btn primary" onClick={onStart}>{last ? "Retake" : "Start"}<Icon name={last ? "replay" : "play"} size={13} /></button>
      </div>
    </section>
  );
}

/** One question. With no pick its options are buttons; after a pick they are disabled, the answer and the pick are
 *  marked with a named icon, and the result says Right or Not quite in words, with the why. */
export function CheckQuestion({ q, i, n, pick, onPick, onNext, stemRef, resultRef }: {
  q: CheckQ; i: number; n: number; pick?: number; onPick(k: number): void; onNext(): void;
  stemRef: RefObject<HTMLParagraphElement>; resultRef: RefObject<HTMLDivElement>;
}) {
  const done = pick !== undefined;
  const right = pick === q.answer;
  return (
    <section className="gpart check-q" aria-labelledby="check-h">
      <h2 className="pane-title-label" id="check-h">Question {i + 1} of {n}</h2>
      <p className="check-stem" id="check-stem" tabIndex={-1} ref={stemRef}><Rich text={q.q} /></p>
      <ol className="opts">
        {q.options.map((o, k) => {
          const isAnswer = done && k === q.answer, isPick = k === pick;
          const mark = isAnswer ? (isPick ? "Your pick, the answer" : "The answer") : isPick ? "Your pick" : null;
          const cls = `opt${isAnswer ? " answer" : isPick ? " wrong" : ""}`;
          return (
            <li key={k}>
              <button type="button" className={cls} disabled={done} aria-describedby="check-stem" onClick={() => onPick(k)}>
                <Kbd>{k + 1}</Kbd><span><Rich text={o} /></span>
                {mark && <span className="mark" role="img" aria-label={mark}><Icon name={isAnswer ? "check" : "close"} size={12} /></span>}
              </button>
            </li>
          );
        })}
      </ol>
      {done && (
        <div className="check-result" id="check-result" tabIndex={-1} ref={resultRef}>
          <p className={`verdict${right ? "" : " miss"}`}><Icon name={right ? "check" : "warn"} size={14} /><span>{right ? "Right" : "Not quite"}</span></p>
          {!right && <p className="check-answer">The answer: <Rich text={q.options[q.answer]} /></p>}
          <p className="why"><Rich text={q.why} /></p>
        </div>
      )}
      {done && (
        <div className="check-nav">
          <button type="button" className="btn primary" onClick={onNext}>{i + 1 < n ? "Next question" : "See results"}<Icon name="right" size={13} /></button>
        </div>
      )}
      <p className="keys">
        <span className="kp"><Kbd>1</Kbd>–<Kbd>{q.options.length}</Kbd> answer</span>
        <span className="kp"><Kbd>Enter</Kbd> next</span>
      </p>
    </section>
  );
}

/** All answered: the score as a quiet count, each question with its result in words and its why, Retake, and the trace. */
export function CheckSummary({ qs, picks, onRetake, traceHref, scoreRef }: {
  qs: CheckQ[]; picks: number[]; onRetake(): void; traceHref: string; scoreRef: RefObject<HTMLParagraphElement>;
}) {
  const right = qs.filter((q, i) => picks[i] === q.answer).length;
  return (
    <section className="gpart check-done" aria-labelledby="check-h">
      <h2 className="pane-title-label" id="check-h">Result</h2>
      <p className="check-score" id="check-score" tabIndex={-1} ref={scoreRef}>{right}/{qs.length} right</p>
      <ol className="check-list">
        {qs.map((q, i) => {
          const ok = picks[i] === q.answer;
          return (
            <li key={i} className={`check-item${ok ? " ok" : ""}`}>
              <span className="mark" aria-hidden="true"><Icon name={ok ? "check" : "warn"} size={13} /></span>
              <div>
                <p className="check-q-text"><Rich text={q.q} /></p>
                <p className="check-verdict">
                  <span className="check-word">{ok ? "Right" : "Not quite"}</span>
                  {" · "}The answer: <Rich text={q.options[q.answer]} />
                </p>
                <p className="why"><Rich text={q.why} /></p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="check-nav">
        <button type="button" className="btn" onClick={onRetake}>Retake<Icon name="replay" size={13} /></button>
        <Link className="btn primary" to={traceHref}>Back to the trace<Icon name="right" size={13} /></Link>
      </div>
    </section>
  );
}

/** Where the run is: `i` is the open question (n once all are seen); `picks[i]` set means its result shows. */
interface Run { i: number; picks: number[] }

/** The check tab: 3 to 5 questions built from the lesson, one at a time. Picks live here only; the score is
 *  reported once, when the last question is answered, so leaving midway saves nothing. */
export default function CheckView({ lesson, last, onDone, traceHref }: { lesson: AnyLesson; last?: Score; onDone(s: Score): void; traceHref: string }) {
  const qs = useMemo(() => buildCheck(lesson), [lesson]);
  const n = qs.length;
  const [run, setRun] = useState<Run | null>(null);
  const stemRef = useRef<HTMLParagraphElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLParagraphElement>(null);

  const q = run && run.i < n ? qs[run.i] : null;
  const pick = run && q ? run.picks[run.i] : undefined;
  const asking = !!q && pick === undefined;
  const showing = !!q && pick !== undefined;

  const start = () => setRun({ i: 0, picks: [] });
  const choose = (k: number) => {
    if (!run || !q || pick !== undefined || k < 0 || k >= q.options.length) return;
    const picks = [...run.picks, k];
    setRun({ i: run.i, picks });
    if (picks.length === n) onDone({ right: qs.filter((x, j) => picks[j] === x.answer).length, total: n });
  };
  const next = () => { if (run && showing) setRun({ i: run.i + 1, picks: run.picks }); };

  useCheckKeys({ pick: asking ? choose : undefined, next: showing ? next : undefined });

  /* Focus follows the work: the question when it appears, the result after a pick, the score at the end. */
  useEffect(() => {
    if (!run) return;
    if (run.i >= n) scoreRef.current?.focus();
    else if (run.picks.length > run.i) resultRef.current?.focus();
    else stemRef.current?.focus();
  }, [run, n]);

  const said = showing ? resultLine(q!, pick!) : run && run.i >= n ? `${qs.filter((x, j) => run.picks[j] === x.answer).length} of ${n} right.` : "";

  return (
    <div className="prose check">
      {!run && <CheckStart n={n} last={last} onStart={start} />}
      {q && <CheckQuestion q={q} i={run!.i} n={n} pick={pick} onPick={choose} onNext={next} stemRef={stemRef} resultRef={resultRef} />}
      {run && !q && <CheckSummary qs={qs} picks={run.picks} onRetake={start} traceHref={traceHref} scoreRef={scoreRef} />}
      <p className="sr" aria-live="polite" aria-atomic="true">{said}</p>
    </div>
  );
}
