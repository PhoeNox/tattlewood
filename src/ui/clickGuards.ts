// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const repeatPause = 1000;

/** For a button whose repeat would change the game again: a double click must not skip ahead. */
export function ignoringRepeats(action: () => void): () => void {
  let lastAccepted = -Infinity;
  return () => {
    const now = Date.now();
    const isTooSoon = now >= lastAccepted && now - lastAccepted < repeatPause;
    if (isTooSoon) return;
    lastAccepted = now;
    action();
  };
}

/** Marks a control inside `droppingDoubleClicks` that is meant to be clicked quickly in a row. */
export const repeatable = { "data-repeatable": "" };

/**
 * For the keydown of a button that stays in place when clicked, such as a `repeatable` one: a held
 * Enter is one press, not a click with each repeat.
 */
export function droppingKeyRepeats(event: KeyboardEvent): void {
  // only Enter clicks on repeating, and a held Tab has to move on
  if (event.repeat && event.key === "Enter") event.preventDefault();
}

/**
 * Drops the second click of a double click anywhere inside the element: after the first, a list or
 * panel may have closed up and put another button under the pointer.
 */
export function droppingDoubleClicks(element: HTMLElement): () => void {
  const drop = (event: MouseEvent) => {
    const isRepeatable = event.target instanceof Element
      && event.target.closest("[data-repeatable]") !== null;
    if (event.detail > 1 && !isRepeatable) event.stopPropagation();
  };
  element.addEventListener("click", drop, { capture: true });
  return () => element.removeEventListener("click", drop, { capture: true });
}
