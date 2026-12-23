// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../session/clock";
import { VOICE_METER_INTERVAL } from "./voiceMeterWorklet";

/**
 * How long a voice counts as speaking after it fell silent, so that the pauses between words
 * do not make the frame flicker.
 */
export const SPEECH_HOLD_MS = 600;

/**
 * How long the meter may still report a sound from before: until the running interval is over, and
 * as long as the sound takes from the microphone to the meter and the report to this page.
 */
const LATE_REPORTS_MS = 4 * VOICE_METER_INTERVAL * 1_000;

export interface SpeechHold {
  readonly hear: (isVoice: boolean) => void;
  /**
   * Forgets what was heard, also a voice that still counts as speaking; the next one counts anew.
   */
  readonly stop: () => void;
  /**
   * For whoever must not pass on what was said until now: stops, and ignores what is heard as long
   * as it may be from before. A voice that goes on after that counts anew.
   */
  readonly startAfresh: () => void;
}

/** Tells at once when a voice starts, and only after SPEECH_HOLD_MS of silence when it ends. */
export function holdSpeech(clock: Clock, passOn: (isSpeaking: boolean) => void): SpeechHold {
  let isSpeaking = false;
  let cancelHold: (() => void) | undefined;
  let ignoresReports = false;
  let cancelIgnoring = () => {};

  function change(next: boolean) {
    if (next === isSpeaking) return;
    isSpeaking = next;
    passOn(next);
  }

  function endHold() {
    cancelHold?.();
    cancelHold = undefined;
  }

  function stop() {
    endHold();
    change(false);
  }

  return {
    hear: (isVoice) => {
      if (ignoresReports) return;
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
    stop,
    startAfresh: () => {
      stop();
      cancelIgnoring();
      ignoresReports = true;
      cancelIgnoring = clock.after(LATE_REPORTS_MS, () => {
        ignoresReports = false;
      });
    },
  };
}
