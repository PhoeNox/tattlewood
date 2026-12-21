// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../session/clock";

/**
 * How long a voice counts as speaking after it fell silent, so that the pauses between words
 * do not make the frame flicker.
 */
export const SPEECH_HOLD_MS = 600;

export interface SpeechHold {
  readonly hear: (isVoice: boolean) => void;
  /** Whoever stops listening has stopped speaking. */
  readonly stop: () => void;
}

/** Tells at once when a voice starts, and only after SPEECH_HOLD_MS of silence when it ends. */
export function holdSpeech(clock: Clock, passOn: (isSpeaking: boolean) => void): SpeechHold {
  let isSpeaking = false;
  let cancelHold: (() => void) | undefined;

  function change(next: boolean) {
    if (next === isSpeaking) return;
    isSpeaking = next;
    passOn(next);
  }

  function endHold() {
    cancelHold?.();
    cancelHold = undefined;
  }

  return {
    hear: (isVoice) => {
      if (isVoice) {
        endHold();
        change(true);
      } else if (isSpeaking && cancelHold === undefined) {
        cancelHold = clock.after(SPEECH_HOLD_MS, () => {
          cancelHold = undefined;
          change(false);
        });
      }
    },
    stop: () => {
      endHold();
      change(false);
    },
  };
}
