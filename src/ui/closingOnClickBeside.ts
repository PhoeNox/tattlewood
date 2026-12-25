// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { on } from "svelte/events";

/**
 * For an effect that runs while something lies open. The pointer has to go down beside it too: a
 * text that is selected by dragging out of it ends in a click on what holds both.
 *
 * In the capture phase, because a click may take away what was clicked.
 */
export function closingOnClickBeside(
  isBeside: (target: Node) => boolean, close: () => void,
): () => void {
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
