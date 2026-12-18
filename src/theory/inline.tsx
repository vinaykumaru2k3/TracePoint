import { Fragment } from "react";
import { Link } from "react-router-dom";
import { sectionOf } from "../curriculum";
import { META_BY_ID } from "../lessons/meta";
import type { Inline } from "./types";

export type Token =
  | { t: "text" | "code" | "bold"; v: string }
  /** A wrong form, struck through. Its body may hold `code`. */
  | { t: "strike"; v: string }
  | { t: "link"; target: string; label: string };

/** Single left-to-right scan. An unclosed marker is plain text. */
export function parseInline(s: Inline): Token[] {
  const out: Token[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ t: "text", v: text });
    text = "";
  };
  let i = 0;
  while (i < s.length) {
    if (s[i] === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > i) {
        flush();
        out.push({ t: "code", v: s.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    } else if (s.startsWith("**", i)) {
      const end = s.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: "bold", v: s.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    } else if (s.startsWith("~~", i)) {
      const end = s.indexOf("~~", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: "strike", v: s.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    } else if (s.startsWith("[[", i)) {
      const end = s.indexOf("]]", i + 2);
      if (end > i + 2) {
        flush();
        const body = s.slice(i + 2, end);
        const bar = body.indexOf("|");
        out.push(bar < 0 ? { t: "link", target: body, label: "" }
          : { t: "link", target: body.slice(0, bar), label: body.slice(bar + 1) });
        i = end + 2;
        continue;
      }
    }
    text += s[i];
    i++;
  }
  flush();
  return out;
}

/** Splits text after its first sentence (a ". " outside `code`), for a headline and its explanation.
 *  Text with one sentence comes back whole, with an empty rest. */
export function leadSplit(s: Inline): [head: Inline, rest: Inline] {
  let code = false;
  for (let i = 0; i < s.length - 1; i++) {
    if (s[i] === "`") code = !code;
    else if (!code && s[i] === "." && s[i + 1] === " ") return [s.slice(0, i + 1), s.slice(i + 2)];
  }
  return [s, ""];
}

/** Raw bodies of the ~~struck~~ spans in `text`, markup inside them kept. */
export function struckSpans(text: Inline): string[] {
  return parseInline(text).flatMap((k) => (k.t === "strike" ? [k.v] : []));
}

export function linkTargets(s: Inline): string[] {
  return parseInline(s).flatMap((k) => (k.t === "link" ? [k.target] : []));
}

/** The text a link shows: its own label, else the guide or lesson name. */
export function linkLabel(k: { target: string; label: string }): string {
  if (k.label) return k.label;
  if (k.target.startsWith("guide:")) {
    const id = k.target.slice(6);
    return `${sectionOf(id)?.name ?? id} guide`;
  }
  return META_BY_ID[k.target]?.title || k.target;
}

/** A cost such as O(n + e) or O(α(n)) in running text. */
const BIG_O = /(O\((?:[^()]|\([^()]*\))*\))/;

/** Plain text with each cost kept whole: it never breaks inside, and reads in the face costs use elsewhere. */
function Costs({ text }: { text: string }) {
  const parts = text.split(BIG_O);
  if (parts.length === 1) return <>{text}</>;
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="bigo">{p}</span> : <Fragment key={i}>{p}</Fragment>))}</>;
}

export function Rich({ text }: { text: Inline }) {
  return (
    <>
      {parseInline(text).map((k, i) => {
        if (k.t === "code") return <code key={i}>{k.v}</code>;
        if (k.t === "bold") return <strong key={i}>{k.v}</strong>;
        if (k.t === "strike") return <s key={i} className="wrong"><Rich text={k.v} /></s>;
        if (k.t === "link") {
          const to = k.target.startsWith("guide:") ? `/guide/${k.target.slice(6)}` : `/${k.target}/learn`;
          return <Link key={i} to={to}>{linkLabel(k)}</Link>;
        }
        return <Costs key={i} text={k.v} />;
      })}
    </>
  );
}

