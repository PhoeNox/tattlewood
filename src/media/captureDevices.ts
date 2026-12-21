// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Readable } from "../session/readable";
import type { PictureSize } from "./pictureSize";

/** The devices of this computer; each call asks the browser, which may ask the user. */
export interface CaptureDevices {
  /** Rejects with DeviceUnavailable, like openCamera. */
  readonly openMicrophone: () => Promise<Microphone>;
  /** Captures at the size that is sent, so that the picture is never scaled afterwards. */
  readonly openCamera: (size: PictureSize) => Promise<CameraDevice>;
}

export interface CaptureDevice {
  /** Resolves when the device stops by itself, for example because it was unplugged. */
  readonly ended: Promise<void>;
  /** The computer no longer shows that the device is in use. */
  readonly release: () => void;
}

export interface Microphone extends CaptureDevice {
  readonly sound: MediaStream;
  /**
   * Whether a voice is heard at this microphone right now; it ends with each pause between words,
   * and whoever shows it holds it a moment longer.
   */
  readonly speaking: Readable<boolean>;
}

export interface CameraDevice extends CaptureDevice {
  readonly picture: MediaStream;
  /** Changes the size of the running picture, without asking the browser anything. */
  readonly resize: (size: PictureSize) => void;
}

export type DeviceProblem = "refused" | "missing" | "failed";

export class DeviceUnavailable extends Error {
  override name = "DeviceUnavailable";
  readonly reason: DeviceProblem;

  constructor(reason: DeviceProblem, options?: ErrorOptions) {
    super(reason, options);
    this.reason = reason;
  }
}
