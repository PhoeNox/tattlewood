// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { DeviceUnavailable, type CaptureDevices, type DeviceProblem } from "./captureDevices";

/** By the name of the error; every other one means that the device does not work. */
const problems: Record<string, DeviceProblem | undefined> = {
  NotAllowedError: "refused",
  NotFoundError: "missing",
};

export const browserDevices: CaptureDevices = {
  openCamera: async () => {
    const picture = await capture({ video: true });
    const tracks = picture.getTracks();
    return {
      picture,
      ended: endOf(tracks),
      release: () => tracks.forEach((track) => track.stop()),
    };
  },
};

async function capture(constraints: MediaStreamConstraints): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (cause) {
    const name = cause instanceof Error ? cause.name : "";
    throw new DeviceUnavailable(problems[name] ?? "failed", { cause });
  }
}

/** A browser does not report the end of a track that was stopped here. */
function endOf(tracks: readonly MediaStreamTrack[]): Promise<void> {
  return new Promise((resolve) => {
    tracks.forEach((track) =>
      track.addEventListener("ended", () => resolve(), { once: true }));
  });
}
