import { Icon, Kbd } from "../design/ui";
import type { Ask } from "../engine/types";
import type { PredictApi } from "./usePredict";

/** The result in words: what the result line shows and the live region says. */
export function resultText(ask: Ask, pick: number): string {
  const right = ask.options[ask.answer];
  return pick === ask.answer ? `Right: ${right}.` : `Not quite. You picked ${ask.options[pick]}; it was ${right}. ${ask.why}`;
}

/** What the predict controls do: an answer (or Show me) is recorded, then the next step is revealed. */
export function predictActions(api: Pick<PredictApi, "answer" | "setOn" | "markOffered">, idx: number, jump: (i: number) => void) {
  const choose = (pick: number | null) => { api.answer(idx, pick); jump(idx + 1); };
  return {
    pick: (n: number) => choose(n),
    skip: () => choose(null),
    accept: () => { api.setOn(true); api.markOffered(); },
    decline: () => api.markOffered(),
  };
}

/** The open question for the move to the next step: options numbered 1 to 4, and Show me to skip it. */
export function PredictAsk({ ask, onPick, onSkip }: { ask: Ask; onPick(n: number): void; onSkip(): void }) {
  return (
    <div className="ask">
      <small>Predict</small>
      <p id="ask-q" tabIndex={-1}>{ask.q}</p>
      <ol className="opts">
        {ask.options.map((o, i) => (
          <li key={o}>
            <button type="button" className="opt" aria-describedby="ask-q" onClick={() => onPick(i)}><Kbd>{i + 1}</Kbd><span>{o}</span></button>
          </li>
        ))}
      </ol>
      <button type="button" className="ask-skip" onClick={onSkip}>Show me</button>
    </div>
  );
}

/** An answered question. `line` is the one-line result that opens the revealed step; without it, the question
 *  comes back as it was asked, with the pick and the answer marked. Show me (a null pick) has no verdict. */
export function PredictResult({ ask, pick, line = false }: { ask: Ask; pick: number | null; line?: boolean }) {
  const right = pick === ask.answer;
  const verdict = pick !== null && (
    <p className={`verdict${right ? "" : " miss"}`}>
      <Icon name={right ? "check" : "close"} size={12} />
      <span>{resultText(ask, pick)}</span>
    </p>
  );
  if (line) return verdict || null;
  return (
    <div className="ask done">
      <small>Predict</small>
      <p>{ask.q}</p>
      <ol className="opts">
        {ask.options.map((o, i) => {
          const isAnswer = i === ask.answer, isPick = i === pick;
          const cls = `opt${isAnswer ? " answer" : isPick ? " wrong" : ""}`;
          const mark = isAnswer ? (isPick ? "Your pick, the answer" : "The answer") : isPick ? "Your pick" : null;
          return (
            <li key={o} className={cls} aria-disabled="true">
              <span className="n" aria-hidden="true">{i + 1}</span><span>{o}</span>
              {mark && <span className="mark" role="img" aria-label={mark}><Icon name={isAnswer ? "check" : "close"} size={12} /></span>}
            </li>
          );
        })}
      </ol>
      {verdict}
      {(pick === null || right) && <p className="why">{ask.why}</p>}
    </div>
  );
}

/** The one-time offer, a quiet line under the step controls. */
export function PredictOffer({ onYes, onNo }: { onYes(): void; onNo(): void }) {
  return (
    <div className="offer">
      <p>Want to guess each move before it's shown?</p>
      <button type="button" className="btn sm" onClick={onYes}>Turn on predict</button>
      <button type="button" className="btn sm" onClick={onNo}>No thanks</button>
    </div>
  );
}
