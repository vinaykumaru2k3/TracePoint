/**
 * Shared setup for behaviour tests that run in jsdom (files that start with `// @vitest-environment jsdom`).
 * jsdom leaves out a few browser APIs the app touches; these stand-ins do nothing, so the tests check
 * what the user can see and do, not layout. Import it first, before anything that renders.
 */
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }) as MediaQueryList;
}
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
window.scrollTo = (() => {}) as typeof window.scrollTo;
Element.prototype.scrollTo ??= function scrollTo() {};

/* jsdom has <dialog> but not its modal methods, and it lets focus land inside a closed dialog, which a
   browser never does (the dialog is not rendered). Match the browser: no focus in a closed dialog, and
   showModal focuses the dialog's first control. */
const dialog = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void };
if (!dialog.showModal || !/native/.test(String(dialog.showModal))) {
  dialog.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
    this.querySelector<HTMLElement>("input, button, select, textarea, a[href], [tabindex]")?.focus();
  };
  dialog.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
}
const focus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function guardedFocus(this: HTMLElement, opts?: FocusOptions) {
  const box = this.closest("dialog");
  if (box && !box.hasAttribute("open")) return;
  focus.call(this, opts);
};

/* jsdom does no layout: SVG measuring returns an empty box, so the scene camera takes its unmeasured fallback. */
const svgProto = SVGElement.prototype as SVGElement & { getBBox?: () => DOMRect };
svgProto.getBBox ??= function getBBox() { return { x: 0, y: 0, width: 0, height: 0 } as DOMRect; };

