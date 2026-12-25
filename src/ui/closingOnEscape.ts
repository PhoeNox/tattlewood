// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const closings: (() => void)[] = [];

function closeLast(event: KeyboardEvent) {
  // held, it is one press; with an input method it only discards the word that is being typed
  if (event.key !== "Escape" || event.repeat || event.isComposing) return;
  closings.at(-1)?.();
}

/**
 * For an effect that runs while something lies open. Wherever the focus is, one Escape closes one
 * thing, the one opened last.
 */
export function closingOnEscape(close: () => void): () => void {
  if (closings.length === 0) window.addEventListener("keydown", closeLast);
  closings.push(close);
  return () => {
    closings.splice(closings.indexOf(close), 1);
    if (closings.length === 0) window.removeEventListener("keydown", closeLast);
  };
}
