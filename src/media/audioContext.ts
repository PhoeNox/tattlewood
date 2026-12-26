// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** Undefined in a browser that cannot open one. */
export function openAudioContext(): AudioContext | undefined {
  try {
    return new AudioContext();
  } catch {
    return undefined;
  }
}

/** A browser may refuse until the page was clicked. */
export function resume(context: AudioContext) {
  if (context.state !== "closed") context.resume().catch(() => {});
}

export function end(context: AudioContext) {
  if (context.state !== "closed") context.close().catch(() => {});
}
