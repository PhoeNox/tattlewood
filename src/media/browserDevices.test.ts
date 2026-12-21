// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test, vi } from "vitest";
import { browserDevices } from "./browserDevices";
import { DeviceUnavailable } from "./captureDevices";

function browserAnswering(getUserMedia: () => Promise<unknown>) {
  const asked = vi.fn(getUserMedia);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: asked } });
  return asked;
}

const { openCamera, openMicrophone } = browserDevices;

test.each([
  { device: "Camera", open: openCamera, asksFor: { video: true }, as: "picture" },
  { device: "microphone", open: openMicrophone, asksFor: { audio: true }, as: "sound" },
])("a $device is opened alone, and its device is released", async ({ open, asksFor, as }) => {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() });
  const captured = { getTracks: () => [track] };
  const asked = browserAnswering(() => Promise.resolve(captured));

  const device = await open();
  expect(asked.mock.calls).toEqual([[asksFor]]);
  expect(device).toHaveProperty(as, captured);
  expect(track.stop).not.toHaveBeenCalled();

  device.release();
  expect(track.stop).toHaveBeenCalledOnce();
});

test.each([
  { device: "Camera", open: openCamera },
  { device: "microphone", open: openMicrophone },
])("a $device tells when it stops by itself", async ({ open }) => {
  const track = new EventTarget();
  browserAnswering(() => Promise.resolve({ getTracks: () => [track] }));
  const device = await open();

  track.dispatchEvent(new Event("ended"));

  await expect(device.ended).resolves.toBeUndefined();
});

test.each([
  { error: "NotAllowedError", reason: "refused" },
  { error: "NotFoundError", reason: "missing" },
  { error: "NotReadableError", reason: "failed" },
])("$error of the browser means that the device is $reason", async ({ error, reason }) => {
  browserAnswering(() => Promise.reject(new DOMException("no", error)));

  const opening = openCamera();

  await expect(opening).rejects.toBeInstanceOf(DeviceUnavailable);
  await expect(opening).rejects.toMatchObject({ reason });
});

test("a browser that offers no devices, as on a page without encryption, has failed", async () => {
  vi.stubGlobal("navigator", {});

  await expect(openCamera()).rejects.toMatchObject({ reason: "failed" });
});
