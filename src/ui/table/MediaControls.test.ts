// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { OwnMedia } from "../../media/mesh";
import { currentLanguage } from "../currentLanguage.svelte";
import MediaControls from "./MediaControls.svelte";

beforeEach(() => currentLanguage.choose("en"));

function renderControls(own: Partial<OwnMedia>) {
  const onturncamera = vi.fn();
  const full: OwnMedia = { takesPart: true, camera: "off", ...own };
  render(MediaControls, { own: full, onturncamera });
  return onturncamera;
}

test.each([
  { camera: "off", action: "Turn Camera on", turnsOn: true },
  { camera: "starting", action: "Turn Camera off", turnsOn: false },
  { camera: "on", action: "Turn Camera off", turnsOn: false },
  { camera: "failed", action: "Turn Camera on", turnsOn: true },
] as const)("one button does the opposite while the Camera is $camera", async ({ camera, action, turnsOn }) => {
  const onturncamera = renderControls({ camera });

  await userEvent.click(screen.getByRole("button", { name: action }));

  expect(onturncamera.mock.calls).toEqual([[turnsOn]]);
});

test("whoever does not take part cannot turn the Camera on", () => {
  renderControls({ takesPart: false });

  expect(screen.getByRole("button", { name: "Turn Camera on" })).toBeDisabled();
});

test.each([
  { camera: "refused", en: /Allow it for this page/, de: /Erlaube sie dieser Seite/ },
  { camera: "missing", en: /finds no camera.*Connect one/, de: /findet keine Kamera.*Schließe eine an/ },
  { camera: "failed", en: /Close the other program/, de: /Schließe das andere Programm/ },
] as const)("a $camera Camera is reported in both languages, with what to change", async ({ camera, en, de }) => {
  const onturncamera = renderControls({ camera });

  expect(screen.getByRole("alert")).toHaveTextContent(en);
  currentLanguage.choose("de");
  await vi.waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(de));

  await userEvent.click(screen.getByRole("button", { name: "Hinweis schließen" }));
  expect(onturncamera.mock.calls).toEqual([[false]]);
});
