// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { on } from "svelte/events";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { focusingClickedButtons, movesFocus } from "./clickFocus";
import { TipTrigger } from "./table/tipTrigger.svelte";

let button: HTMLButtonElement;
let written: HTMLSpanElement;
let stopListening: () => void;

beforeEach(() => {
  button = document.createElement("button");
  written = document.createElement("span");
  button.append(written);
  document.body.append(button);
  stopListening = on(window, "click", focusingClickedButtons, { capture: true });
});

afterEach(() => {
  stopListening();
  button.remove();
  vi.useRealTimers();
});

/** As the mouse or a finger clicks, but unlike user-event without focusing anything. */
function click(detail = 1) {
  const clicked = new MouseEvent("click", { bubbles: true, detail });
  written.dispatchEvent(clicked);
}

test("a button has the focus before its own handlers see a click on what is written on it", () => {
  let focused: Element | null = null;
  button.addEventListener("click", () => (focused = document.activeElement));

  click();

  expect(focused).toBe(button);
});

test("a click made by code leaves the focus alone", () => {
  click(0);

  expect(button).not.toHaveFocus();
});

test("a press of a user without a pointer moves the focus, unless a field of its form has it", () => {
  // jsdom makes no trusted events, so the rule is told of one
  const press = { detail: 0, isTrusted: true };
  const form = document.createElement("form");
  const send = document.createElement("button");
  const field = document.createElement("input");
  form.append(field, send);
  document.body.append(form);

  field.focus();

  expect(movesFocus(press, send)).toBe(false);
  expect(movesFocus(press, button)).toBe(true);
  form.replaceWith(field);
  field.focus();
  expect(movesFocus(press, button)).toBe(true);
  field.remove();
});

test("a button that ignores clicks, as a disc does during a Vote, does not take the focus", () => {
  button.setAttribute("aria-disabled", "true");

  click();

  expect(button).not.toHaveFocus();
});

test("a click dropped after a long press for a tip leaves the focus alone, as does a key after it", () => {
  vi.useFakeTimers();
  new TipTrigger().attach(button);
  const touched = new PointerEvent("pointerdown", { pointerType: "touch" });
  button.dispatchEvent(touched);
  vi.runAllTimers();

  click();
  click(0);

  expect(button).not.toHaveFocus();
});
