// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writable, type Readable } from "../session/readable";
import { VOICE_METER_NAME, voiceMeterWorklet } from "./voiceMeterWorklet";

/**
 * From this level on, a sound counts as a voice: about -34 dB of full scale. The browser has
 * already evened out the level and taken out noise, so speech lies clearly above it and a quiet
 * room clearly below.
 */
export const VOICE_LEVEL = 0.02;

export interface VoiceMeter {
  readonly speaking: Readable<boolean>;
  readonly stop: () => void;
}

/**
 * Measures only this one voice, so that nothing is measured of the voices of others. Whoever cannot
 * be measured, or while the browser does not let the measuring run, is not speaking; the
 * microphone itself works all the same.
 */
export function measureVoice(sound: MediaStream): VoiceMeter {
  const speaking = writable(false);
  const context = openContext();
  if (context === undefined) return { speaking, stop: () => {} };
  const hear = (level: number) => {
    if (context.state === "running") speaking.set(level >= VOICE_LEVEL);
  };
  context.addEventListener("statechange", () => {
    if (context.state === "running") return;
    speaking.set(false);
    resume(context);
  });
  resume(context);
  listen(context, sound, hear).catch(() => end(context));
  return {
    speaking,
    stop: () => {
      end(context);
      speaking.set(false);
    },
  };
}

function openContext(): AudioContext | undefined {
  try {
    return new AudioContext();
  } catch {
    return undefined;
  }
}

/** A browser may refuse until the page was clicked; the next change of state asks again. */
function resume(context: AudioContext) {
  if (context.state !== "closed") context.resume().catch(() => {});
}

function end(context: AudioContext) {
  if (context.state !== "closed") context.close().catch(() => {});
}

async function listen(
  context: AudioContext, sound: MediaStream, hear: (level: number) => void,
) {
  const source = new Blob([voiceMeterWorklet], { type: "text/javascript" });
  const address = URL.createObjectURL(source);
  try {
    await context.audioWorklet.addModule(address);
  } finally {
    URL.revokeObjectURL(address);
  }
  const meter = new AudioWorkletNode(context, VOICE_METER_NAME);
  meter.port.onmessage = ({ data }) => hear(data as number);
  const unheard = context.createGain();
  unheard.gain.value = 0;
  const voice = context.createMediaStreamSource(sound);
  voice.connect(meter).connect(unheard).connect(context.destination);
}
