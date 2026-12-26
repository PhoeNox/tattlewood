// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const repeatPause = 1000;

/** For a button whose repeat would change the game again: a double click must not skip ahead. */
export function ignoringRepeats(action: () => void): () => void {
  let lastAccepted = -Infinity;
  return () => {
    if (isJustAfter(lastAccepted)) return;
    lastAccepted = Date.now();
    action();
  };
}

/**
 * Right after a button has taken the place of another one, a click on it was still meant for that
 * one. Both moments are those of the computer's clock, in milliseconds.
 */
export function isJustAfter(moment: number): boolean {
  const now = Date.now();
  return now >= moment && now - moment < repeatPause;
}

/** Marks a control inside `droppingDoubleClicks` that is meant to be clicked quickly in a row. */
export const repeatable = { "data-repeatable": "" };

/**
 * For the keydown of the whole page, in the capture phase: a held Enter is one press, not a click
 * with each repeat. Only in a multi-line field does it go on breaking lines.
 */
export function droppingKeyRepeats(event: KeyboardEvent): void {
  // only Enter clicks on repeating, and a held Tab has to move on
  const isLineBreak = event.target instanceof HTMLTextAreaElement;
  if (event.repeat && event.key === "Enter" && !isLineBreak) event.preventDefault();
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
