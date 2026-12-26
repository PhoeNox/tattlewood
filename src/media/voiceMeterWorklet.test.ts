// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, expect, test, vi } from "vitest";
import { VOICE_METER_NAME, VOICE_METER_INTERVAL, voiceMeterWorklet } from "./voiceMeterWorklet";

const sampleRate = 48_000;
const quantum = 128;
const quantaPerReport = Math.ceil((sampleRate * VOICE_METER_INTERVAL) / quantum);

/** Runs the source as a browser does in the thread of the sound. */
async function workletProcessor() {
  const reported: number[] = [];
  const registered: Record<
    string,
    new () => { process: (inputs: Float32Array[][]) => boolean }
  > = {};
  class AudioWorkletProcessor {
    readonly port = { postMessage: (level: number) => reported.push(level) };
  }
  const registerProcessor = (name: string, processor: never) => (registered[name] = processor);
  vi.stubGlobal("registerProcessor", registerProcessor);
  vi.stubGlobal("AudioWorkletProcessor", AudioWorkletProcessor);
  vi.stubGlobal("sampleRate", sampleRate);
  await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(voiceMeterWorklet)}`);
  const processor = new registered[VOICE_METER_NAME]();
  const feed = (input: Float32Array[]) => {
    for (let quantumIndex = 0; quantumIndex < quantaPerReport; quantumIndex += 1) {
      expect(processor.process([input])).toBe(true);
    }
  };
  return { reported, feed };
}

afterEach(() => vi.unstubAllGlobals());

test("the level of each interval is reported, and an input without a channel counts as silence", async () => {
  const { reported, feed } = await workletProcessor();

  feed([new Float32Array(quantum).fill(0.5)]);
  feed([]);

  expect(reported).toHaveLength(2);
  expect(reported[0]).toBeCloseTo(0.5);
  expect(reported[1]).toBe(0);
});
