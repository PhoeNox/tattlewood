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

test("a Camera is opened without the microphone, and its device is released", async () => {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() });
  const picture = { getTracks: () => [track] };
  const asked = browserAnswering(() => Promise.resolve(picture));

  const camera = await browserDevices.openCamera();
  expect(asked.mock.calls).toEqual([[{ video: true }]]);
  expect(camera.picture).toBe(picture);
  expect(track.stop).not.toHaveBeenCalled();

  camera.release();
  expect(track.stop).toHaveBeenCalledOnce();
});

test("a Camera tells when its device stops by itself", async () => {
  const track = new EventTarget();
  browserAnswering(() => Promise.resolve({ getTracks: () => [track] }));
  const camera = await browserDevices.openCamera();

  track.dispatchEvent(new Event("ended"));

  await expect(camera.ended).resolves.toBeUndefined();
});

test.each([
  { error: "NotAllowedError", reason: "refused" },
  { error: "NotFoundError", reason: "missing" },
  { error: "NotReadableError", reason: "failed" },
])("$error of the browser means that the device is $reason", async ({ error, reason }) => {
  browserAnswering(() => Promise.reject(new DOMException("no", error)));

  const opening = browserDevices.openCamera();

  await expect(opening).rejects.toBeInstanceOf(DeviceUnavailable);
  await expect(opening).rejects.toMatchObject({ reason });
});

test("a browser that offers no devices, as on a page without encryption, has failed", async () => {
  vi.stubGlobal("navigator", {});

  await expect(browserDevices.openCamera()).rejects.toMatchObject({ reason: "failed" });
});
