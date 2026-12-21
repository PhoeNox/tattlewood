// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writable, type Readable } from "../session/readable";
import { DeviceUnavailable, type CaptureDevice, type DeviceProblem } from "./captureDevices";

export type DeviceState = "off" | "starting" | "on" | DeviceProblem;

export interface SwitchState<Device> {
  readonly deviceState: DeviceState;
  /** Only while it is on. */
  readonly device?: Device;
}

export interface DeviceSwitch<Device> {
  readonly state: Readable<SwitchState<Device>>;
  /** Turning it off also forgets why it could not be turned on. */
  readonly turn: (on: boolean) => void;
}

export function openDeviceSwitch<Device extends CaptureDevice>(
  open: () => Promise<Device>,
): DeviceSwitch<Device> {
  const state = writable<SwitchState<Device>>({ deviceState: "off" });
  let isWanted = false;
  let isAsking = false;
  let device: Device | undefined;

  function turn(on: boolean) {
    if (!on) {
      turnOff("off");
    } else if (!isWanted) {
      isWanted = true;
      state.set({ deviceState: "starting" });
      if (!isAsking) void ask();
    }
  }

  function turnOff(deviceState: "off" | DeviceProblem) {
    isWanted = false;
    device?.release();
    device = undefined;
    state.set({ deviceState });
  }

  /** What was clicked meanwhile counts, so that the browser asks only once at a time. */
  async function ask() {
    isAsking = true;
    try {
      const opened = await open();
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

  function use(opened: Device) {
    device = opened;
    state.set({ deviceState: "on", device: opened });
    void opened.ended.then(() => {
      if (device === opened) turnOff("failed");
    });
  }

  return { state, turn };
}
