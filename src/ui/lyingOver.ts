// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { focusedElement, returningFocusTo } from "./focusReturn";
import { onNewcomer } from "./talk/onNewcomer.svelte";

export interface LyingOver {
  /** Takes it away. */
  readonly close: () => void;
  /** An exception: a click beside it leaves it open. */
  readonly staysAtClickBeside?: boolean;
  /** An exception: it closes as well when something beside it takes the focus. */
  readonly closesAtFocusBeside?: boolean;
  /** An exception: the shortcuts of the page go on acting beside it. */
  readonly leavesKeys?: boolean;
}

interface Opened {
  readonly close: () => void;
  readonly holdsKeys: boolean;
}

/** The one opened last is the last. */
const opened: Opened[] = [];

/**
 * How whatever lies over the page behaves, be it a dialog, a menu or a sheet. Called while a
 * component is created, for {@attach} on the element for as long as that is open. Whatever has the
 * focus at that moment counts as its opener, so an attachment that moves the focus comes after it.
 *
 * It closes
 *
 * - with Escape, which wherever the focus is closes one thing, the one opened last,
 * - with a click beside it, other than on its opener, which may close it by itself,
 * - when someone new can hear this person, because it would hide who is listening,
 *
 * and no shortcut acts beneath it. Closed, it returns the focus to its opener, or to what
 * {@link standingInForFocus} names once that is gone; for a newcomer the Private Talk takes it.
 * Whatever departs from that names the exception.
 */
export function lyingOver(
  {
    close, staysAtClickBeside = false, closesAtFocusBeside = false, leavesKeys = false,
  }: LyingOver,
): Attachment<HTMLElement> {
  const entry: Opened = { close, holdsKeys: !leavesKeys };
  let returnsFocus = true;

  onNewcomer(() => {
    if (!opened.includes(entry)) return;
    returnsFocus = false;
    close();
  });

  return (element) => {
    const opener = focusedElement();
    const returnFocus = opener && returningFocusTo(opener);
    const isBeside = (target: Node) => !element.contains(target) && !opener?.contains(target);
    returnsFocus = true;
    const endings = [
      remember(entry),
      staysAtClickBeside ? undefined : closingOnClickBeside(isBeside, close),
      closesAtFocusBeside ? closingOnFocusBeside(isBeside, close) : undefined,
    ];
    return () => {
      endings.forEach((end) => end?.());
      if (returnsFocus) returnFocus?.();
    };
  };
}

/**
 * For an effect that runs while something is entered that Escape ends, though nothing lies over the
 * page. It takes its turn among what does.
 */
export function endingOnEscape(end: () => void): () => void {
  return remember({ close: end, holdsKeys: false });
}

/** Whether something lies over the page that keeps the shortcuts from acting beneath it. */
export function areKeysHeld(): boolean {
  return opened.some(({ holdsKeys }) => holdsKeys);
}

function remember(entry: Opened): () => void {
  if (opened.length === 0) window.addEventListener("keydown", closeLast);
  opened.push(entry);
  return () => {
    opened.splice(opened.indexOf(entry), 1);
    if (opened.length === 0) window.removeEventListener("keydown", closeLast);
  };
}

function closeLast(event: KeyboardEvent) {
  // held, it is one press; with an input method it only discards the word that is being typed
  if (event.key !== "Escape" || event.repeat || event.isComposing) return;
  opened.at(-1)?.close();
}

/**
 * The pointer has to go down beside it too: a text that is selected by dragging out of it ends in a
 * click on what holds both.
 *
 * In the capture phase, because a click may take away what was clicked.
 */
function closingOnClickBeside(isBeside: (target: Node) => boolean, close: () => void): () => void {
  let wentDownBeside = true;

  function notePointer({ target }: PointerEvent) {
    wentDownBeside = isBeside(target as Node);
  }

  function closeIfBeside({ target, detail }: MouseEvent) {
    // it may have moved away from under a double click
    if (detail > 1 || !isBeside(target as Node)) return;
    const isByKey = detail === 0;
    if (isByKey || wentDownBeside) close();
  }

  const endings = [
    on(window, "pointerdown", notePointer, { capture: true }),
    on(window, "click", closeIfBeside, { capture: true }),
  ];
  return () => endings.forEach((end) => end());
}

function closingOnFocusBeside(isBeside: (target: Node) => boolean, close: () => void): () => void {
  return on(window, "focusin", ({ target }) => {
    if (isBeside(target as Node)) close();
  });
}
