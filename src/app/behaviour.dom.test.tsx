// @vitest-environment jsdom
/* Behaviour tests: the real app in jsdom, driven the way a learner drives it (clicks and keys), checked by
   what they can see (roles, names, text) and by the URL. No mocked React, no markup strings. */
import "../test/dom";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "./App";

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname + l.search}</output>;
}

function open(path: string) {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter>);
  return { user, where: () => screen.getByTestId("where").textContent };
}

const slider = () => screen.getByRole("slider", { name: "Step" });

describe("stepping through a lesson", () => {
  it("Next moves one step, updates the URL, the timeline and the page title", async () => {
    const { user, where } = open("/stack");
    expect(slider()).toHaveAttribute("aria-valuenow", "1");
    await user.click(screen.getByRole("button", { name: /^Next/ }));
    expect(slider()).toHaveAttribute("aria-valuenow", "2");
    expect(where()).toBe("/stack/2");
    expect(document.title).toMatch(/^Stack · step 2 of \d+/);
    expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
  });

  it("the arrow keys step forward and back from anywhere on the page", async () => {
    const { user, where } = open("/stack/3");
    await user.keyboard("{ArrowRight}");
    expect(where()).toBe("/stack/4");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(where()).toBe("/stack/2");
  });

  it("the timeline slider handles its own keys once: one arrow is one step, End is the last step", async () => {
    const { where } = open("/stack/2");
    const s = slider();
    const last = s.getAttribute("aria-valuemax");
    act(() => s.focus());
    fireEvent.keyDown(s, { key: "ArrowRight" });
    expect(where()).toBe("/stack/3");
    fireEvent.keyDown(s, { key: "End" });
    expect(where()).toBe(`/stack/${last}`);
    expect(s).toHaveAttribute("aria-valuetext", expect.stringMatching(new RegExp(`^Step ${last} of ${last}: `)));
  });

  it("a link to a step past the run's end lands on a real step", () => {
    const { where } = open("/stack/999");
    const now = Number(slider().getAttribute("aria-valuenow"));
    expect(now).toBe(Number(slider().getAttribute("aria-valuemax")));
    expect(where()).toMatch(/^\/stack\//);
  });
});

describe("predict mode", () => {
  it("holds at a question; a key picks an answer, the step after it opens and says right or wrong", async () => {
    localStorage.setItem("tracepoint-predict", "1");
    const { user, where } = open("/stack");
    let guard = 0;
    while (!document.getElementById("ask-q") && guard++ < 20) await user.keyboard("{ArrowRight}");
    const q = document.getElementById("ask-q");
    expect(q, "a question opens on the default run").not.toBeNull();
    const at = Number(slider().getAttribute("aria-valuenow"));
    const options = screen.getAllByRole("button").filter((b) => b.closest(".ask") && /^\s*[1-4]/.test(b.textContent ?? ""));
    expect(options.length).toBeGreaterThanOrEqual(2);
    await user.keyboard("1");
    expect(Number(slider().getAttribute("aria-valuenow"))).toBe(at + 1);
    expect(where()).toBe(`/stack/${at + 1}`);
    const verdict = document.querySelector(".verdict");
    expect(verdict).not.toBeNull();
    expect(verdict!.textContent).toMatch(/^(Right: |Not quite\. You picked )/);
  });
});

describe("app chrome", () => {
  it("the theme button switches to dark and is remembered", async () => {
    const { user } = open("/stack");
    const button = screen.getByRole("button", { name: "Dark theme" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await user.click(button);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem("tracepoint-theme")).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "true");
    document.documentElement.removeAttribute("data-theme");
  });

  it("search opens on Ctrl+K, filters by what you type, and Enter opens the lesson", async () => {
    const { user, where } = open("/stack");
    await user.keyboard("{Control>}k{/Control}");
    const box = await screen.findByRole("combobox", { name: "Search lessons" });
    expect(box).toHaveFocus();
    await user.type(box, "dijkstra");
    const list = screen.getByRole("listbox");
    expect(within(list).getAllByRole("option")[0]).toHaveTextContent(/Dijkstra/);
    await user.keyboard("{Enter}");
    expect(where()).toMatch(/^\/dijkstra/);
  });

  it("the theory and trace tabs switch views and URLs", async () => {
    const { user, where } = open("/stack");
    await user.click(screen.getAllByRole("link", { name: /theory/i })[0]);
    expect(where()).toBe("/stack/learn");
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });
});
