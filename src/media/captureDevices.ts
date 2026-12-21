// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** The devices of this computer; each call asks the browser, which may ask the user. */
export interface CaptureDevices {
  /** Rejects with DeviceUnavailable, like openCamera. */
  readonly openMicrophone: () => Promise<Microphone>;
  readonly openCamera: () => Promise<CameraDevice>;
}

export interface CaptureDevice {
  /** Resolves when the device stops by itself, for example because it was unplugged. */
  readonly ended: Promise<void>;
  /** The computer no longer shows that the device is in use. */
  readonly release: () => void;
}

export interface Microphone extends CaptureDevice {
  readonly sound: MediaStream;
}

export interface CameraDevice extends CaptureDevice {
  readonly picture: MediaStream;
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
