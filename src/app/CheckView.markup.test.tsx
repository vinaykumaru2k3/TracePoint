import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { buildCheck } from "../check/build";
import { LESSON_BY_ID } from "../lessons";
import { CheckQuestion, CheckStart, CheckSummary, resultLine } from "./CheckView";

const qs = buildCheck(LESSON_BY_ID["arrays"]);
const bug = qs.find((q) => q.options.some((o) => o.includes("`")))!;
const ref = { current: null };
const html = (el: JSX.Element) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);
const ask = (pick?: number) => html(<CheckQuestion q={bug} i={1} n={qs.length} pick={pick} onPick={() => {}} onNext={() => {}} stemRef={ref} resultRef={ref} />);

describe("CheckQuestion markup", () => {
  it("renders option text holding backticks as code inside the button", () => {
    const h = ask();
    expect(bug).toBeTruthy();
    const btns = h.match(/<button[^>]*class="opt"[^>]*>.*?<\/button>/g) ?? [];
    expect(btns).toHaveLength(bug.options.length);
    expect(btns.some((b) => b.includes("<code>"))).toBe(true);
    expect(h).toContain('aria-describedby="check-stem"');
    expect(h).toContain('id="check-stem" tabindex="-1"');
  });
  it("after a wrong pick: disabled options, an icon and words, the answer and its why", () => {
    const h = ask((bug.answer + 1) % bug.options.length);
    expect((h.match(/<button[^>]*class="opt[^"]*"[^>]*disabled=""/g) ?? [])).toHaveLength(bug.options.length);
    expect(h).toContain("Not quite");
    expect(h).toContain('aria-label="The answer"');
    expect(h).toMatch(/id="check-result"[^>]*tabindex="-1"/);
    expect(h).toContain("<svg");
    expect(h).toContain("Next question");
  });
  it("words the result for the live region in plain text", () => {
    expect(resultLine(bug, bug.answer)).toMatch(/^Right\. /);
    const wrong = resultLine(bug, (bug.answer + 1) % bug.options.length);
    expect(wrong).toMatch(/^Not quite\. The answer is a\[size - 1\]\. /);
    expect(wrong).not.toContain("`");
    expect(wrong).not.toContain("~~");
  });
});

describe("CheckStart and CheckSummary markup", () => {
  it("start keeps a calm count", () => {
    const h = html(<CheckStart n={5} last={{ right: 3, total: 5 }} onStart={() => {}} />);
    expect(h).toContain("5 questions · about 2 min");
    expect(h).toContain("Last time 3/5");
    expect(h).toContain("Retake");
  });
  it("summary links back to the trace and shows the score", () => {
    const picks = qs.map((q) => q.answer);
    const h = html(<CheckSummary qs={qs} picks={picks} onRetake={() => {}} traceHref="/arrays/1?in=1" scoreRef={ref} />);
    expect(h).toContain(`${qs.length}/${qs.length}`);
    expect(h).toContain('href="/arrays/1?in=1"');
    expect(h).not.toMatch(/!/);
  });
});
