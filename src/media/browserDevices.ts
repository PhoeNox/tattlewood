// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  DeviceUnavailable, type CaptureDevice, type CaptureDevices, type DeviceProblem,
} from "./captureDevices";
import { PICTURE_FRAME_RATE, type PictureSize } from "./pictureSize";
import { measureVoice } from "./voiceMeter";

/** By the name of the error; every other one means that the device does not work. */
const problems: Record<string, DeviceProblem | undefined> = {
  NotAllowedError: "refused",
  NotFoundError: "missing",
};

export const browserDevices: CaptureDevices = {
  openMicrophone: async () => {
    const sound = await capture({ audio: true });
    const { speaking, stop } = measureVoice(sound);
    const { ended, release } = deviceOf(sound);
    return {
      sound,
      speaking,
      ended,
      release: () => {
        stop();
        release();
      },
    };
  },
  openCamera: async (size) => {
    const picture = await capture({ video: videoOf(size) });
    return {
      picture,
      ...deviceOf(picture),
      resize: (next) => {
        const [track] = picture.getVideoTracks();
        track.applyConstraints(videoOf(next)).catch(keepSize);
      },
    };
  },
};

function videoOf({ width, height }: PictureSize): MediaTrackConstraints {
  return {
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: PICTURE_FRAME_RATE },
  };
}

/** A camera that cannot take the new size goes on at the old one. */
function keepSize() {}

async function capture(constraints: MediaStreamConstraints): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (cause) {
    const name = cause instanceof Error ? cause.name : "";
    throw new DeviceUnavailable(problems[name] ?? "failed", { cause });
  }
}

function deviceOf(captured: MediaStream): CaptureDevice {
  const tracks = captured.getTracks();
  return {
    ended: endOf(tracks),
    release: () => tracks.forEach((track) => track.stop()),
  };
}

/** A browser does not report the end of a track that was stopped here. */
function endOf(tracks: readonly MediaStreamTrack[]): Promise<void> {
  return new Promise((resolve) => {
    tracks.forEach((track) =>
      track.addEventListener("ended", () => resolve(), { once: true }));
  });
}
