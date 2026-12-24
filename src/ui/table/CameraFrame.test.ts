// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test } from "vitest";
import { currentLanguage } from "../currentLanguage.svelte";
import CameraFrame from "./CameraFrame.svelte";
import type { FrameMedia } from "./frameMedia";

const nothing: FrameMedia = {
  mirrored: false, away: false, disconnected: false, connecting: false, microphoneOff: false,
  speaking: false, unseen: false,
};

function renderFrame(shown: Partial<FrameMedia>) {
  render(CameraFrame, { label: "Camera", symbolCorner: "top left", ...nothing, ...shown });
  return screen.getByRole("group", { name: "Camera" });
}

test.each([
  { shown: {}, en: "", de: "" },
  { shown: { disconnected: true }, en: "Not connected", de: "Nicht verbunden" },
  { shown: { connecting: true }, en: "Connecting", de: "Verbindung wird aufgebaut" },
  { shown: { microphoneOff: true }, en: "Microphone off", de: "Mikrofon aus" },
  { shown: { speaking: true }, en: "Speaking", de: "Spricht" },
  { shown: { unseen: true }, en: "Night: nobody sees you", de: "Nacht: Niemand sieht dich" },
])("a frame with $shown says \"$en\" and nothing else, in German as well", async ({ shown, en, de }) => {
  currentLanguage.choose("en");
  const frame = renderFrame(shown);
  expect(frame.textContent?.trim()).toBe(en);

  currentLanguage.choose("de");
  await tick();
  expect(frame.textContent?.trim()).toBe(de);
});

test("the hint that nobody sees the own Camera explains more when asked", () => {
  currentLanguage.choose("de");

  const frame = renderFrame({ unseen: true });

  const hint = within(frame).getByText("Nacht: Niemand sieht dich");
  expect(hint).toHaveAttribute("title", expect.stringContaining("bleibt an"));
});
