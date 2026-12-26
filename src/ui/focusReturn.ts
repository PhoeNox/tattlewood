// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { tick } from "svelte";
import type { Attachment } from "svelte/attachments";

type StandIn = () => HTMLElement | undefined;

const standIns = new WeakMap<Element, StandIn>();

/** An element that got the focus only because nothing better was left, until it loses it. */
let parkedOn: HTMLElement | undefined;

/**
 * For {@attach} on what holds buttons that open something over the page. When that closes and its
 * button is gone or hidden, the focus goes to the button given here, or without one to the element
 * itself. The innermost element that still has something to focus counts.
 */
export function standingInForFocus(button?: StandIn): Attachment<HTMLElement> {
  return (element) => {
    standIns.set(element, button ?? (() => element));
  };
}

/** What the user has focused. An element that only stands in for lost buttons does not count. */
export function focusedElement(): HTMLElement | undefined {
  const focused = document.activeElement as HTMLElement | null;
  const isNothing = focused === null || focused === document.body || focused === parkedOn;
  return isNothing ? undefined : focused;
}

/** Whether the focus went with something that is gone, hidden or covered. */
export function isFocusLost(): boolean {
  const focused = focusedElement();
  return focused === undefined || isOutOfReach(focused);
}

/** Hidden, or covered by what lies over it, so that no click reaches it either. */
export function isOutOfReach(element: Element): boolean {
  return element.closest("[hidden], [inert]") !== null;
}

/**
 * Called while the opener is still there. The function returned gives it the focus, or what stands
 * in for it by then, once the page is up to date. Whatever else has taken the focus keeps it.
 */
export function returningFocusTo(opener: HTMLElement): () => void {
  const candidates = [() => opener, ...standInsAround(opener)];
  return () => void tick().then(() => {
    if (isFocusLost()) candidates.some((candidate) => takesFocus(candidate()));
  });
}

/** From the inside out. */
function standInsAround(element: Element): StandIn[] {
  const { parentElement } = element;
  if (parentElement === null) return [];
  const standIn = standIns.get(parentElement);
  const further = standInsAround(parentElement);
  return standIn === undefined ? further : [standIn, ...further];
}

function takesFocus(element: HTMLElement | null | undefined): boolean {
  if (!element?.isConnected || isOutOfReach(element)) return false;
  if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) parkOn(element);
  element.focus();
  return document.activeElement === element;
}

/** Not for good, or a browser such as Safari would focus it at each click on a button in it. */
function parkOn(element: HTMLElement) {
  element.tabIndex = -1;
  parkedOn = element;
  element.addEventListener("blur", () => {
    element.removeAttribute("tabindex");
    if (parkedOn === element) parkedOn = undefined;
  }, { once: true });
}
