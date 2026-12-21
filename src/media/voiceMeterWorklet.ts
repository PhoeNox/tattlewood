// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export const VOICE_METER_NAME = "voice-meter";

/** How often the level is reported, in seconds. */
export const VOICE_METER_INTERVAL = 0.05;

/** The samples that a worklet gets at a time. */
const RENDER_QUANTUM = 128;

/**
 * The source of a worklet, which runs on the thread of the sound and not on that of the page, so a
 * tab in the background does not slow it down. It reports the level of each interval as a number
 * between 0 and 1; an input without a channel, as when the microphone is gone, is silence.
 */
export const voiceMeterWorklet = `
registerProcessor("${VOICE_METER_NAME}", class extends AudioWorkletProcessor {
  sumOfSquares = 0;
  samples = 0;

  process(inputs) {
    const [channel] = inputs[0];
    if (channel === undefined) {
      this.samples += ${RENDER_QUANTUM};
    } else {
      for (const sample of channel) this.sumOfSquares += sample * sample;
      this.samples += channel.length;
    }
    if (this.samples >= sampleRate * ${VOICE_METER_INTERVAL}) {
      this.port.postMessage(Math.sqrt(this.sumOfSquares / this.samples));
      this.sumOfSquares = 0;
      this.samples = 0;
    }
    return true;
  }
});
`;
