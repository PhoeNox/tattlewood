// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writable, type Readable } from "../session/readable";
import {
  DeviceUnavailable, type CameraDevice, type CaptureDevices, type DeviceProblem,
} from "./captureDevices";

export type DeviceState = "off" | "starting" | "on" | DeviceProblem;

export interface CameraState {
  readonly camera: DeviceState;
  /** Only while the Camera is on. */
  readonly picture?: MediaStream;
}

export interface CameraSwitch {
  readonly state: Readable<CameraState>;
  /** Turning it off also forgets why it could not be turned on. */
  readonly turn: (on: boolean) => void;
}

export function openCameraSwitch(openCamera: CaptureDevices["openCamera"]): CameraSwitch {
  const state = writable<CameraState>({ camera: "off" });
  let isWanted = false;
  let isAsking = false;
  let device: CameraDevice | undefined;

  function turn(on: boolean) {
    if (!on) {
      turnOff("off");
    } else if (!isWanted) {
      isWanted = true;
      state.set({ camera: "starting" });
      if (!isAsking) void ask();
    }
  }

  function turnOff(camera: "off" | DeviceProblem) {
    isWanted = false;
    device?.release();
    device = undefined;
    state.set({ camera });
  }

  /** What was clicked meanwhile counts, so that the browser asks only once at a time. */
  async function ask() {
    isAsking = true;
    try {
      const opened = await openCamera();
      if (isWanted) {
        use(opened);
      } else {
        opened.release();
      }
    } catch (error) {
      if (!(error instanceof DeviceUnavailable)) throw error;
      if (isWanted) turnOff(error.reason);
    } finally {
      isAsking = false;
    }
  }

  function use(opened: CameraDevice) {
    device = opened;
    state.set({ camera: "on", picture: opened.picture });
    void opened.ended.then(() => {
      if (device === opened) turnOff("failed");
    });
  }

  return { state, turn };
}
