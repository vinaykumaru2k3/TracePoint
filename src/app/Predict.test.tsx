import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Ask } from "../engine/types";
import { text, walk } from "../test/hookHarness";
import { PredictAsk, PredictOffer, PredictResult, predictActions, resultText } from "./Predict";

const ASK: Ask = { q: "Which half is kept?", options: ["Left half", "Right half"], answer: 1, why: "6 < 14, so the target is right of mid." };
const buttons = (tree: unknown) => walk(tree).filter((e) => e.type === "button");
const click = (b: { props: Record<string, unknown> }) => (b.props.onClick as () => void)();

describe("PredictAsk", () => {
  it("ties every option to the question", () => {
    const html = renderToStaticMarkup(<PredictAsk ask={ASK} onPick={() => {}} onSkip={() => {}} />);
    expect(html).toContain('id="ask-q"');
    expect(html).toContain('tabindex="-1"');
    const opts = html.match(/<button[^>]*class="opt"[^>]*>/g) ?? [];
    expect(opts.length).toBe(2);
    for (const o of opts) expect(o).toContain('aria-describedby="ask-q"');
  });
  it("picks by option index", () => {
    const onPick = vi.fn();
    const tree = PredictAsk({ ask: ASK, onPick, onSkip: () => {} });
    click(buttons(tree).filter((b) => b.props.className === "opt")[1]);
    expect(onPick).toHaveBeenCalledWith(1);
  });
  it("Show me skips", () => {
    const onSkip = vi.fn();
    const tree = PredictAsk({ ask: ASK, onPick: () => {}, onSkip });
    click(buttons(tree).find((b) => text(b) === "Show me")!);
    expect(onSkip).toHaveBeenCalled();
  });
});

describe("PredictResult", () => {
  it("says a wrong pick plainly, with both options, the reason and a named mark", () => {
    const html = renderToStaticMarkup(<PredictResult ask={ASK} pick={0} />);
    expect(html).toContain("Not quite");
    expect(html).toContain("Left half");
    expect(html).toContain("Right half");
    expect(html).toContain("6 &lt; 14, so the target is right of mid.");
    expect(html).toMatch(/role="img" aria-label="[^"]+"/);
    expect(html).toContain('aria-disabled="true"');
  });
  it("says a right pick with no wrong mark anywhere", () => {
    const html = renderToStaticMarkup(<PredictResult ask={ASK} pick={1} />);
    expect(html).toContain("Right");
    expect(html).not.toMatch(/class="[^"]*\bwrong\b/);
  });
  it("as one line, keeps an icon and the words", () => {
    const right = renderToStaticMarkup(<PredictResult ask={ASK} pick={1} line />);
    expect(right).toContain("<svg");
    expect(right).toContain("Right: Right half");
    const wrong = renderToStaticMarkup(<PredictResult ask={ASK} pick={0} line />);
    expect(wrong).toContain("<svg");
    expect(wrong).toContain("Not quite. You picked Left half; it was Right half.");
  });
  it("words the result for the live region", () => {
    expect(resultText(ASK, 1)).toBe("Right: Right half.");
    expect(resultText(ASK, 0)).toBe(`Not quite. You picked Left half; it was Right half. ${ASK.why}`);
  });
});

describe("PredictOffer", () => {
  it("offers once, in one line with two buttons", () => {
    const onYes = vi.fn(), onNo = vi.fn();
    const tree = PredictOffer({ onYes, onNo });
    expect(text(tree)).toContain("Want to guess each move before it's shown?");
    const [yes, no] = buttons(tree);
    expect(text(yes)).toBe("Turn on predict");
    expect(text(no)).toBe("No thanks");
    click(yes); click(no);
    expect(onYes).toHaveBeenCalled();
    expect(onNo).toHaveBeenCalled();
  });
});

describe("predictActions", () => {
  const fake = () => ({ answer: vi.fn(), setOn: vi.fn(), markOffered: vi.fn() });
  it("a pick records it and reveals the next step", () => {
    const api = fake(), jump = vi.fn();
    predictActions(api, 1, jump).pick(1);
    expect(api.answer).toHaveBeenCalledWith(1, 1);
    expect(jump).toHaveBeenCalledWith(2);
  });
  it("Show me records a skip and reveals the next step", () => {
    const api = fake(), jump = vi.fn();
    predictActions(api, 4, jump).skip();
    expect(api.answer).toHaveBeenCalledWith(4, null);
    expect(jump).toHaveBeenCalledWith(5);
  });
  it("the offer: yes turns predict on, and both answers close it", () => {
    const api = fake();
    predictActions(api, 3, () => {}).decline();
    expect(api.markOffered).toHaveBeenCalledTimes(1);
    expect(api.setOn).not.toHaveBeenCalled();
    predictActions(api, 3, () => {}).accept();
    expect(api.markOffered).toHaveBeenCalledTimes(2);
    expect(api.setOn).toHaveBeenCalledWith(true);
  });
});
