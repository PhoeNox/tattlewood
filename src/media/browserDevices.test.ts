// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { beforeEach, expect, test, vi } from "vitest";
import { writable } from "../session/readable";
import { browserDevices } from "./browserDevices";
import { DeviceUnavailable } from "./captureDevices";
import { measureVoice } from "./voiceMeter";

vi.mock("./voiceMeter");

const meter = { speaking: writable(false), stop: vi.fn() };
beforeEach(() => vi.mocked(measureVoice).mockReturnValue(meter));

function browserAnswering(getUserMedia: () => Promise<unknown>) {
  const asked = vi.fn(getUserMedia);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: asked } });
  return asked;
}

const { openCamera, openMicrophone } = browserDevices;

const size = { width: 240, height: 180, frameRate: 15, maxBitrate: 130_000 };
const better = { width: 640, height: 480, frameRate: 24, maxBitrate: 800_000 };

function videoOf({ width, height, frameRate }: typeof size) {
  return {
    video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: frameRate } },
  };
}

test.each([
  { device: "Camera", open: () => openCamera(size), asksFor: videoOf(size), as: "picture" },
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
  { device: "Camera", open: () => openCamera(size) },
  { device: "microphone", open: openMicrophone },
])("a $device tells when it stops by itself", async ({ open }) => {
  const track = new EventTarget();
  browserAnswering(() => Promise.resolve({ getTracks: () => [track] }));
  const device = await open();

  track.dispatchEvent(new Event("ended"));

  await expect(device.ended).resolves.toBeUndefined();
});

test.each([
  { camera: "a Camera", answer: () => Promise.resolve() },
  {
    camera: "a Camera that cannot take it",
    answer: () => Promise.reject(new DOMException("no", "OverconstrainedError")),
  },
])("$camera is told the new size of its running picture without asking the browser again", async ({ answer }) => {
  const track = Object.assign(
    new EventTarget(), { stop: vi.fn(), applyConstraints: vi.fn(answer) },
  );
  const captured = { getTracks: () => [track], getVideoTracks: () => [track] };
  const asked = browserAnswering(() => Promise.resolve(captured));
  const camera = await openCamera(size);

  camera.resize(better);

  expect(track.applyConstraints.mock.calls).toEqual([[videoOf(better).video]]);
  expect(asked).toHaveBeenCalledOnce();
  expect(track.stop).not.toHaveBeenCalled();
});

test("a microphone tells whether a voice is heard in the sound it sends, and stops measuring once released", async () => {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() });
  const sound = { getTracks: () => [track] };
  browserAnswering(() => Promise.resolve(sound));

  const microphone = await openMicrophone();

  expect(measureVoice).toHaveBeenCalledExactlyOnceWith(sound);
  expect(microphone.speaking).toBe(meter.speaking);
  expect(meter.stop).not.toHaveBeenCalled();

  microphone.release();
  expect(meter.stop).toHaveBeenCalledOnce();
});

test.each([
  { error: "NotAllowedError", reason: "refused" },
  { error: "NotFoundError", reason: "missing" },
  { error: "NotReadableError", reason: "failed" },
])("$error of the browser means that the device is $reason", async ({ error, reason }) => {
  browserAnswering(() => Promise.reject(new DOMException("no", error)));

  const opening = openCamera(size);

  await expect(opening).rejects.toBeInstanceOf(DeviceUnavailable);
  await expect(opening).rejects.toMatchObject({ reason });
});

test("a browser that offers no devices, as on a page without encryption, has failed", async () => {
  vi.stubGlobal("navigator", {});

  await expect(openCamera(size)).rejects.toMatchObject({ reason: "failed" });
});
