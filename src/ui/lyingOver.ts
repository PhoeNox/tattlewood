// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { onNewcomer } from "./talk/onNewcomer.svelte";

/**
 * By the user with Escape, a click or a button of its own, or by someone new who can hear them. The
 * newcomer leaves the focus to the Private Talk, so nothing takes it back then.
 */
export type ClosedBy = "user" | "newcomer";

export interface LyingOver {
  /** Takes it away. */
  readonly close: (by: ClosedBy) => void;
  /** What closes it by itself, so that a click there is not one beside it. */
  readonly toggledBy?: () => HTMLElement;
  /** An exception: a click beside it leaves it open. */
  readonly staysAtClickBeside?: boolean;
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
 * component is created, for {@attach} on the element for as long as that is open. It closes
 *
 * - with Escape, which wherever the focus is closes one thing, the one opened last,
 * - with a click beside it,
 * - when someone new can hear this person, because it would hide who is listening,
 *
 * and no shortcut acts beneath it. Whatever departs from that names the exception.
 */
export function lyingOver(
  { close, toggledBy, staysAtClickBeside = false, leavesKeys = false }: LyingOver,
): Attachment<HTMLElement> {
  const closeForUser = () => close("user");
  const entry: Opened = { close: closeForUser, holdsKeys: !leavesKeys };

  onNewcomer(() => {
    if (opened.includes(entry)) close("newcomer");
  });

  return (element) => {
    const isBeside = (target: Node) =>
      !element.contains(target) && !toggledBy?.().contains(target);
    const forget = remember(entry);
    const stopListening = staysAtClickBeside
      ? undefined
      : closingOnClickBeside(isBeside, closeForUser);
    return () => {
      stopListening?.();
      forget();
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
