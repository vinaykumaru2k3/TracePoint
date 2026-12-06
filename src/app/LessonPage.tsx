import { Fragment, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { sectionOf } from "../curriculum";
import { Icon, Kbd, KindChip, MetricCard } from "../design/ui";
import { usePlayer } from "../engine/usePlayer";
import { runOpOf, stepName } from "../engine/stepName";
import type { AnyLesson } from "../engine/types";
import { useKeyboard } from "../hooks/useKeyboard";
import { useMedia } from "../hooks/useMedia";
import { useTip } from "../hooks/useTip";
import { KEYS_SEEN_KEY, useStoredFlag } from "../hooks/useStoredFlag";
import { usePageFocus, usePageTitle } from "../hooks/usePage";
import type { Checks, Score } from "../hooks/useChecks";
import type { Progress } from "../hooks/useProgress";
import { CameraContext, ZoomContext, type Shot, type Zoom } from "../iso/IsoScene";
import SceneFit from "../iso/SceneFit";
import { LazyLesson } from "../lessons/load";
import { DEFAULT_LESSON, META_BY_ID } from "../lessons/meta";
import CodeCard from "./CodeCard";
import { LearnList, MemoryStrip, describeMemory, resultLabel, shownMetrics } from "./LessonParts";
import RunForm from "./RunForm";
import Scrubber from "./Scrubber";
import { PredictAsk, PredictOffer, PredictResult, predictActions, resultText } from "./Predict";
import { usePredict } from "./usePredict";
import { runMax, useLessonRun } from "./useLessonRun";
import CourseDrawer, { NARROW } from "./CourseDrawer";

/* Matches the phone block in app.css, where the colour key folds. */
const PHONE = "(max-width: 560px)";
import CourseSidebar from "./CourseSidebar";
import ErrorBoundary, { SceneError } from "./ErrorBoundary";
import SideCol from "./SideCol";
import type { ExplorerKind, ExplorerPrefs } from "../hooks/useExplorer";
import TheoryView, { LessonTabs } from "./TheoryView";

/* The check view and its question builder load on demand: they stay out of the entry bundle. */
const CheckView = lazy(() => import("./CheckView"));

interface Props {
  view: "theory" | "trace" | "check"; progress: Progress; onVisit(id: string, idx: number): void; courseOpen: boolean; onCloseCourse(): void;
  explorer: ExplorerPrefs; onExplorer(kind: ExplorerKind, open: boolean): void;
  /** Lesson-check scores; the CheckView reads and reports them. */
  checks: Checks; onScore(id: string, s: Score): void;
}

/** Below 0.85 px per scene unit the smallest scene labels drop under about 9px; read at 1:1 instead. */
const LENS = { floor: 0.85, read: 1 };
const WHOLE_KEY = "tracepoint-whole";

const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Route: /<lesson>/<step>?in=<own input>, with step counted from 1, or /<lesson>/learn for the theory tab. */
export default function LessonPage(props: Props) {
  const { lessonId = "", step } = useParams();
  const meta = META_BY_ID[lessonId];
  if (!meta) return <Navigate to={`/${DEFAULT_LESSON}/1`} replace />;
  /* The lesson's chunk loads on demand. Until it arrives nothing below runs, so no progress is reported. */
  return (
    <LazyLesson key={meta.id} id={meta.id} fallback={<LoadingFrame id={meta.id} title={meta.title} {...props} />}>
      {(lesson) => <LessonView lesson={lesson} stepParam={step} {...props} />}
    </LazyLesson>
  );
}

/** The page frame while a lesson's chunk loads: the course tree stays, and the centre holds the stage's height, so nothing jumps when the lesson arrives. */
function LoadingFrame({ id, title, view, progress, checks, courseOpen, onCloseCourse, explorer, onExplorer }: Props & { id: string; title: string }) {
  const narrow = useMedia(NARROW);
  const sidebar = <CourseSidebar currentId={id} currentIdx={0} progress={progress} checks={checks} />;
  const busy = <main className="lesson-loading card" aria-busy="true" aria-label={`Loading ${title}`} />;
  if (narrow) {
    return <div className="page flow"><CourseDrawer open={courseOpen} onClose={onCloseCourse}>{sidebar}</CourseDrawer>{busy}</div>;
  }
  const kind: ExplorerKind = view === "trace" ? "trace" : "read";
  const open = explorer[kind];
  return (
    <div className={`page${open ? "" : " side-shut"}`}>
      <SideCol open={open} onToggle={() => onExplorer(kind, !open)}>{sidebar}</SideCol>
      <div className="center">{busy}</div>
      <aside className="right" aria-label="Explanation and code" />
    </div>
  );
}

function LessonView({ lesson, stepParam, view, progress, onVisit, courseOpen, onCloseCourse, explorer, onExplorer, checks, onScore }: Props & { lesson: AnyLesson; stepParam?: string }) {
  const navigate = useNavigate();
  const narrow = useMedia(NARROW);
  const phone = useMedia(PHONE);
  const [params] = useSearchParams();
  /* The input lives in the URL, so a custom run can be shared and survives a reload. The notice for a bad link is derived from it too. */
  const asked = params.get("in");
  const { text, linkError, steps, query, isDefault } = useLessonRun(lesson, asked);
  const last = steps.length - 1;

  const wanted = Number.parseInt(stepParam ?? "1", 10);
  const idx = Math.max(0, Math.min(last, Number.isFinite(wanted) ? wanted - 1 : 0));
  const setIdx = useCallback((i: number) => navigate(`/${lesson.id}/${i + 1}${query}`, { replace: true }), [navigate, lesson.id, query]);
  /* Predict: while a question is open at this step, every later step stays hidden, the timeline included,
     and autoplay holds there rather than skipping it. */
  const predict = usePredict(lesson, steps, text);
  const player = usePlayer(last, idx, setIdx, view === "trace", predict.open(idx) !== null);
  /* The camera reads big drawings up close; the viewer can ask for the whole drawing instead. */
  const [whole, setWhole] = useStoredFlag(WHOLE_KEY, false);
  const [cropped, setCropped] = useState(false);
  /* A run from the form keeps the form open, even when a shared link had forced it open and nothing is stored. */
  const [ranIn, setRanIn] = useState("");
  const toggleWhole = useCallback(() => setWhole(!whole), [whole, setWhole]);
  /* Show all disables itself when it turns the whole view off and nothing is cropped; focus moves on so it is not lost. */
  const speedRef = useRef<HTMLButtonElement>(null);
  const onWhole = () => { toggleWhole(); if (whole && !cropped) speedRef.current?.focus(); };
  /* The key legend teaches the keys once: it stays for this visit after a key press (no jump in the layout) and is gone on the next load. */
  const [keysSeen, setKeysSeen] = useStoredFlag(KEYS_SEEN_KEY, false);
  const [latched, setLatched] = useState(!keysSeen);
  /* Show tips again (keysSeen back to false) brings the legend back at once. */
  if (!keysSeen && !latched) setLatched(true);
  const showKeys = latched;
  /* The first-visit tip under the timeline goes once dismissed, or once the viewer reaches step 3 on their own. */
  const { showTip, dismissTip } = useTip(idx);
  const zoom = useMemo<Zoom>(() => ({ lens: LENS, whole, onCrop: setCropped }), [whole]);
  /* The theory and check tabs are reading pages: no steps, no progress, the code at rest. */
  const check = view === "check";
  const theory = view !== "trace";

  /* Saved progress counts steps of the default run only. A custom run keeps its own furthest step, keyed by its input. */
  const [custom, setCustom] = useState({ text: lesson.defaultText, max: 0 });
  useEffect(() => {
    /* The theory tab never counts toward progress. */
    if (theory) return;
    if (isDefault) { onVisit(lesson.id, idx); setCustom((m) => (m.max ? { text: m.text, max: 0 } : m)); }
    else setCustom((m) => runMax(m, text, idx));
  }, [theory, isDefault, text, lesson.id, idx, onVisit]);

  /* A new lesson or tab starts at the top of the page on narrow screens, where the page scrolls. */
  useEffect(() => { if (narrow) window.scrollTo({ top: 0 }); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Widening the window brings the in-page course back, so the drawer is done. */
  useEffect(() => { if (!narrow) onCloseCourse(); }, [narrow, onCloseCourse]);

  const [boxes, setBoxes] = useState<Shot[] | null>(null);

  const step = steps[idx];
  const reached = Math.min(last, isDefault ? Math.max(progress[lesson.id] ?? 0, idx) : custom.text === text ? Math.max(custom.max, idx) : idx);
  const sec = sectionOf(lesson.section);
  const nn = (i: number) => String(i + 1).padStart(steps.length > 99 ? 3 : 2, "0");
  /* A stop's name (see stepName): when one op names most of the run, the stop falls back to the step's kind. */
  const runOp = useMemo(() => runOpOf(steps), [steps]);
  /* The Next pulse only invites the first press; it stops once the learner moves or plays. */
  const cue = idx === 0 && !player.playing;
  const railName = (i: number) => stepName(steps, i, runOp);

  const ask = theory ? null : predict.open(idx);
  const answered = ask || theory ? undefined : predict.picked(idx);
  const doneAsk = answered ? predict.askAt(idx) : null;
  /* The step an answer revealed opens with its result; Show me (a null pick) has none. */
  const prevAsk = idx > 0 && !theory ? predict.askAt(idx - 1) : null;
  const prevPick = prevAsk ? predict.picked(idx - 1)?.pick ?? null : null;
  const verdict = prevAsk && prevPick !== null ? resultText(prevAsk, prevPick) : "";
  /* After an answer focus goes to the revealed step's heading; a question that opens takes focus otherwise. */
  const revealed = useRef(false);
  const acts = predictActions(predict, idx, (i) => { revealed.current = true; player.jump(i); });
  /* Keys share the click path: while a question is open, → and Enter are Show me and 1 to 4 pick an option. */
  useKeyboard({
    prev: player.back, next: ask ? acts.skip : () => player.jump(idx + 1), first: () => player.jump(0), last: () => player.jump(last),
    toggle: player.toggle, reset: player.reset, whole: () => { if (cropped || whole) toggleWhole(); },
    onStep: () => { if (!keysSeen) setKeysSeen(true); },
    predict: lesson.predict ? predict.toggle : undefined,
    pick: ask ? (n) => { if (n < ask.options.length) acts.pick(n); } : undefined,
    enter: ask ? acts.skip : undefined,
  }, view === "trace");
  const offer = !theory && !!lesson.predict && !predict.on && !predict.offered && idx >= 3;
  /* Shown once is offered: it stays for this visit and does not come back on the next. */
  const { offerShown } = predict;
  useEffect(() => { if (offer) offerShown(); }, [offer, offerShown]);
  /* The offer leaves once answered; unless a question opens in its place, focus goes to the step's Next button. */
  const offerDone = useRef(false);
  const afterOffer = (act: () => void) => () => { offerDone.current = true; act(); };
  useEffect(() => {
    if (offer || !offerDone.current) return;
    offerDone.current = false;
    if (document.getElementById("ask-q")) return;
    document.querySelector<HTMLElement>(phone ? "[data-step-controls] .btn.primary" : "#step-controls .btn.primary")?.focus();
  }, [offer, phone]);
  const h2Ref = useRef<HTMLHeadingElement>(null);
  const asking = ask !== null;
  /* Focus moves only when the step or the open question changes, never on the first render (StrictMode's second effect run included). */
  const focusedFor = useRef({ idx, asking });
  useEffect(() => {
    const was = focusedFor.current;
    if (was.idx === idx && was.asking === asking) return;
    focusedFor.current = { idx, asking };
    if (revealed.current) { revealed.current = false; h2Ref.current?.focus(); return; }
    /* Scrubbing by keyboard keeps focus on the slider. */
    if (asking && document.activeElement?.getAttribute("role") !== "slider") document.getElementById("ask-q")?.focus();
  }, [idx, asking]);
  /* On a phone an open question must sit above the fixed step bar. The watch note steps aside (CSS); when the step's
     sentence is long that is not enough, so the page scrolls just far enough to clear the bar, the drawing kept in view. */
  useEffect(() => {
    if (!phone || !asking) return;
    const q = document.getElementById("ask-q"), bar = document.querySelector(".stepbar");
    if (!q || !bar) return;
    const over = q.getBoundingClientRect().bottom + 8 - bar.getBoundingClientRect().top;
    if (over > 0) window.scrollBy({ top: over });
  }, [phone, asking, idx]);
  const hiddenStep = predict.hidden;
  const scrubName = useCallback((i: number) => (hiddenStep(i, idx) ? "?" : stepName(steps, i, runOp)), [hiddenStep, idx, steps, runOp]);
  const scrubHidden = useCallback((i: number) => hiddenStep(i, idx), [hiddenStep, idx]);
  const stepTitle = useCallback((i: number) => (hiddenStep(i, idx) ? "Hidden until you answer" : steps[i].title), [hiddenStep, idx, steps]);

  const run = (raw: string) => {
    player.stop();
    setRanIn(lesson.id);
    navigate(`/${lesson.id}/1${raw === lesson.defaultText ? "" : `?in=${encodeURIComponent(raw)}`}`);
    /* On one column the input sits below the drawing, so bring the new run into view. */
    if (narrow) requestAnimationFrame(() => document.getElementById("stage")?.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" }));
  };

  const sidebar = <CourseSidebar currentId={lesson.id} currentIdx={isDefault && !theory ? idx : 0} progress={progress} checks={checks} />;
  /* On the trace the explorer starts folded so the stage gets the width; the theory tab is a reading page. */
  const sideKind: ExplorerKind = theory ? "read" : "trace";
  const sideOpen = explorer[sideKind];
  const sideCol = <SideCol open={sideOpen} onToggle={() => onExplorer(sideKind, !sideOpen)}>{sidebar}</SideCol>;
  const pageCls = `page${sideOpen ? "" : " side-shut"}`;
  const stepOf = `Step ${idx + 1} of ${steps.length}`;
  /* The tab names the lesson and step; a new lesson or tab moves focus to its heading. */
  usePageTitle(check ? `${lesson.title} · check · Tracepoint` : theory ? `${lesson.title} · theory · Tracepoint` : `${lesson.title} · step ${idx + 1} of ${steps.length} · Tracepoint`);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  usePageFocus(h1Ref, `${lesson.id}/${view}`);
  /* One announcement per step: its number, title and text. Quiet while playing, so it does not queue up;
     pausing announces the step it landed on. */
  const said = player.playing ? "" : `${verdict ? `${verdict}${verdict.endsWith(".") ? "" : "."} ` : ""}${stepOf}. ${step.title}. ${step.text}`;
  const sceneState = describeMemory(lesson.memory(step));

  const playLabel = player.playing ? "Pause" : idx === last ? "Replay" : "Play";

  const head = (
    <header className={`lesson-head${theory ? "" : " trace-head"}`} key="head">
      <nav className="crumb" aria-label="Breadcrumb">
        <span>dsa</span><span className="sep" aria-hidden="true">/</span>
        {sec && <><span>{sec.id}</span><span className="sep" aria-hidden="true">/</span></>}
        <span className="cur" aria-current="page">{lesson.id}</span>
      </nav>
      <h1 ref={h1Ref} tabIndex={-1}>{lesson.title}</h1>
      <p className="meta">{lesson.minutes} min · {lesson.level} · {steps.length} steps</p>
      <p className="sub">{lesson.subtitle}</p>
      <LessonTabs id={lesson.id} view={view} search={query} />
    </header>
  );

  const legendList = (
    <ul className="legend" aria-label="Colour key">
      {lesson.legend.map((l: { cls: string; label: string }) => <li key={l.label}><i className={`swatch ${l.cls}`} aria-hidden="true" />{l.label}</li>)}
    </ul>
  );
  const stage = (
    <section className="stagecard" id="stage" aria-label="Animated diagram" aria-describedby="scene-state" key="stage">
      <p className="sr" id="scene-state">{sceneState}</p>
      <div className="stage">
        <div className="stage-top">
          <div className="metrics" aria-label="Live values">
            {shownMetrics(lesson.metrics(step) as { label: string; value: string | number }[]).map((m, i) => (
              <Fragment key={m.label}>
                {i > 0 && <span className="sep" aria-hidden="true">·</span>}
                <MetricCard {...m} />
              </Fragment>
            ))}
          </div>
          <div className="stage-ctl">
            <button className="btn sm zoom" type="button" onClick={onWhole} disabled={!cropped && !whole} aria-pressed={whole} title="Fit the whole drawing on the stage, or read it up close (F)">
              <Icon name={whole ? "focus" : "expand"} size={12} />Show all
            </button>
            {lesson.predict && <button className="btn sm predict-tgl" type="button" onClick={predict.toggle} aria-pressed={predict.on} aria-label="Predict" title="Guess each move before it is shown"><Icon name="guess" size={12} /><span className="lbl">Predict</span></button>}
            <button className="btn sm reset" type="button" onClick={player.reset} disabled={idx === 0} aria-label="Reset"><Icon name="replay" size={12} /><span className="lbl">Reset</span></button>
            <button className="btn sm speed" ref={speedRef} type="button" onClick={player.cycleSpeed} aria-label={`Playback speed ${player.speed}×`}>Speed {player.speed}×</button>
            <button className="btn play" type="button" onClick={player.toggle} aria-label={playLabel}>
              <Icon name={player.playing ? "pause" : idx === last ? "replay" : "play"} size={12} />
              <span className="lbl">{playLabel}</span>
              {player.playing && <span className="tick" key={idx} style={{ animationDuration: `${player.ms}ms` }} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <ZoomContext.Provider value={zoom}>
          <CameraContext.Provider value={boxes?.[idx] ?? null}>
            <ErrorBoundary resetKey={`${text}#${idx}`} fallback={() => <SceneError />}>
              <lesson.Scene step={step} />
            </ErrorBoundary>
          </CameraContext.Provider>
        </ZoomContext.Provider>
        <div className="stage-foot">
          {/* On a phone the key folds to its swatches, so the explanation stays on the first screen. */}
          {phone ? (
            <details className="legend-fold">
              <summary>
                <span className="legend-dots" aria-hidden="true">{lesson.legend.map((l: { cls: string; label: string }) => <i key={l.label} className={`swatch ${l.cls}`} />)}</span>
                Colour key
              </summary>
              {legendList}
            </details>
          ) : legendList}
          {step.op && step.ret !== undefined && (
            <div className="result">
              <small>{resultLabel(step.op, step.kind === "recap")}</small>
              <b className={step.ret === "void" ? "void" : step.ret === "throws" ? "throws" : ""}>{step.ret}</b>
              {step.retNote && <em>{step.retNote}</em>}
            </div>
          )}
        </div>
        {/* The off-screen fit pass draws every step; if one fails, the camera just stays wide. */}
        <ErrorBoundary resetKey={text} fallback={() => null}>
          <SceneFit steps={steps} Scene={lesson.Scene} onFit={setBoxes} />
        </ErrorBoundary>
      </div>
    </section>
  );

  const rail = (
    <Fragment key="rail">
      <Scrubber steps={steps} idx={idx} reached={reached} name={scrubName} title={stepTitle} hidden={scrubHidden} onJump={player.jump} />
      {showTip && (
        <div className="tip">
          <p>
            <span className="tip-fine">Step with <Kbd>←</Kbd> and <Kbd>→</Kbd>, drag the timeline, or open "Try your own input" below.</span>
            <span className="tip-coarse">Tap Next, or drag the timeline.</span>
          </p>
          <button className="icon-btn" type="button" aria-label="Dismiss tip" onClick={dismissTip}><Icon name="close" size={12} /></button>
        </div>
      )}
    </Fragment>
  );

  /* Keyed on the run, so Back and Forward give the form a fresh draft that follows the URL. */
  const form = <RunForm key={`run:${text}\n${linkError}`} lesson={lesson} text={text} linkError={linkError} asked={asked} step={idx} custom={!isDefault} open={ranIn === lesson.id} onRun={run} />;

  const memory = <MemoryStrip key="mem" lesson={lesson} step={step} />;

  const explain = (
    <section className={`card explain${ask ? " asking" : ""}`} aria-label="Explanation" key="explain">
      <div className="pane-title" aria-hidden="true">TRACE</div>
      {prevAsk && prevPick !== null && <PredictResult ask={prevAsk} pick={prevPick} line />}
      <div className="head"><span className="stephead"><b>#{nn(idx)}</b>{" "}{railName(idx)}</span><KindChip kind={step.kind} /></div>
      <h2 ref={h2Ref} tabIndex={-1}>{step.title}</h2>
      <p className="say">{step.text}</p>
      <p className="sr" aria-live="polite" aria-atomic="true">{said}</p>
      <div className="idea"><small>watch</small><div>{step.idea}</div></div>
      {ask ? <PredictAsk ask={ask} onPick={acts.pick} onSkip={acts.skip} />
        : doneAsk && answered && <PredictResult ask={doneAsk} pick={answered.pick} />}
      <div className="nav" id="step-controls">
        <button className="btn" type="button" onClick={player.back} disabled={idx === 0}><Icon name="left" />Back</button>
        <button className={`btn primary${cue ? " cue" : ""}`} type="button" onClick={ask ? acts.skip : player.next}><span>{ask ? "Show me" : idx >= last ? "Start over" : `Next: ${railName(idx + 1)}`}</span><Icon name={idx >= last ? "replay" : "right"} /></button>
      </div>
      {offer && <PredictOffer onYes={afterOffer(acts.accept)} onNo={afterOffer(acts.decline)} />}
      {showKeys
        ? <p className="keys"><span className="kp"><Kbd>←</Kbd><Kbd>→</Kbd> step</span><span className="kp"><Kbd>Home</Kbd><Kbd>End</Kbd> ends</span><span className="kp"><Kbd>Space</Kbd> play</span><span className="kp"><Kbd>R</Kbd> reset</span><span className="kp"><Kbd>F</Kbd> show all</span>{lesson.predict && <span className="kp"><Kbd>P</Kbd> predict</span>}{ask && <><span className="kp"><Kbd>1</Kbd>–<Kbd>4</Kbd> answer</span><span className="kp"><Kbd>Enter</Kbd> show me</span></>}</p>
        : <p className="keys-hint">Keys: see ? (How to use) in the top bar.</p>}
    </section>
  );

  /* The theory tab shows the code at rest: no line is lit. */
  const restStep = useMemo(() => ({ ...steps[0], anchors: [] }), [steps]);
  const code = theory ? <CodeCard key="code" lesson={lesson} step={restStep} idx={0} idle="Open the trace tab to see which lines run." /> : <CodeCard key="code" lesson={lesson} step={step} idx={idx} />;
  const learn = <LearnList key="learn" items={lesson.learn.map(([t, test]) => [t, steps.slice(0, reached + 1).some(test)] as const)} />;

  if (theory) {
    const body = check
      ? (
        <Suspense key="body" fallback={<p className="check-wait" aria-busy="true">Loading the check…</p>}>
          <CheckView key={lesson.id} lesson={lesson} last={checks[lesson.id]} onDone={(s) => onScore(lesson.id, s)} traceHref={`/${lesson.id}/1${query}`} />
        </Suspense>
      )
      : <TheoryView lesson={lesson} search={query} key="body" />;
    const label = check ? "Lesson check" : "Lesson theory";
    if (narrow) {
      return (
        <div className="page flow">
          <CourseDrawer open={courseOpen} onClose={onCloseCourse}>{sidebar}</CourseDrawer>
          <main className="flow-main guide" aria-label={label}>
            {head}
            <div className="gbody card">{body}</div>
            {code}
          </main>
        </div>
      );
    }
    return (
      <div className={pageCls}>
        {sideCol}
        <div className="center">
          <main className="lesson card guide" aria-label={label}>{head}<div className="gbody">{body}</div></main>
        </div>
        <aside className="right" aria-label="Code">{code}</aside>
      </div>
    );
  }

  /* Narrow screens: one column in reading order, so tab order and screen readers follow what is on screen. */
  if (narrow) {
    return (
      <div className="page flow">
        <CourseDrawer open={courseOpen} onClose={onCloseCourse}>{sidebar}</CourseDrawer>
        <main className="flow-main" aria-label="Lesson">
          {[head, stage, explain, rail, code, form, memory, learn]}
        </main>
        {/* Back and Next stay under the thumb while the page scrolls. */}
        <nav className="stepbar" aria-label="Step controls" data-step-controls="">
          {/* The view switch scrolls away on a phone; the way back to theory stays under the thumb. */}
          <Link className="btn to-theory" to={`/${lesson.id}/learn${query}`} aria-label="Theory" title="Theory"><Icon name="file" /></Link>
          <button className="btn" type="button" onClick={player.back} disabled={idx === 0} aria-label="Back"><Icon name="left" /></button>
          <span className="stepbar-at">Step {idx + 1}/{steps.length} · <b>{ask ? "?" : railName(idx)}</b></span>
          <button className={`btn primary${cue ? " cue" : ""}`} type="button" onClick={ask ? acts.skip : player.next}><span>{ask ? "Show me" : idx >= last ? "Start over" : "Next"}</span><Icon name={idx >= last ? "replay" : "right"} /></button>
        </nav>
      </div>
    );
  }

  return (
    <div className={pageCls}>
      {sideCol}
      <div className="center">
        <main className="lesson card" aria-label="Lesson">{[head, stage, rail, form, memory]}</main>
      </div>
      <aside className="right" aria-label="Explanation and code">{[explain, code, learn]}</aside>
    </div>
  );
}
