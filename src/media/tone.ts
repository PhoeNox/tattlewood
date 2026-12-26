// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { end, openAudioContext, resume } from "./audioContext";

/** Two soft notes in hertz, the higher one last. */
const NOTES = [523, 784];
const NOTE_GAP_S = 0.22;
const NOTE_S = 1.2;
const VOLUME = 0.12;

/**
 * Plays it once, or nothing if the browser refuses. The returned function ends it, so that a
 * browser which refused does not make up for it at a later click.
 */
export function playTone(): () => void {
  const context = openAudioContext();
  if (context === undefined) return () => {};
  resume(context);
  NOTES.forEach((frequency, index) => playNote(context, frequency, index * NOTE_GAP_S));
  return () => end(context);
}

function playNote(context: AudioContext, frequency: number, start: number) {
  const loudness = context.createGain();
  // swells and fades, since a sudden start or end clicks
  loudness.gain.setValueAtTime(0, start);
  loudness.gain.linearRampToValueAtTime(VOLUME, start + 0.03);
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_S);
  const note = new OscillatorNode(context, { frequency });
  note.connect(loudness).connect(context.destination);
  note.start(start);
  note.stop(start + NOTE_S);
}
