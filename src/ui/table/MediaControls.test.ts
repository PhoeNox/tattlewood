// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { OwnMedia } from "../../media/mesh";
import { currentLanguage } from "../currentLanguage.svelte";
import MediaControls from "./MediaControls.svelte";

beforeEach(() => currentLanguage.choose("en"));

function renderControls(own: Partial<OwnMedia>) {
  const turned = { microphone: vi.fn(), camera: vi.fn() };
  const full: OwnMedia = { takesPart: true, replaced: false, microphone: "off", camera: "off", speaking: false, ...own };
  render(MediaControls, {
    own: full, onturnmicrophone: turned.microphone, onturncamera: turned.camera,
  });
  return turned;
}

const devices = [
  { device: "microphone", other: "camera", name: "microphone" },
  { device: "camera", other: "microphone", name: "Camera" },
] as const;

test.each(devices.flatMap((device) => [
  { ...device, state: "off", action: "on", turnsOn: true } as const,
  { ...device, state: "starting", action: "off", turnsOn: false } as const,
  { ...device, state: "on", action: "off", turnsOn: false } as const,
  { ...device, state: "failed", action: "on", turnsOn: true } as const,
]))("one button does the opposite while the $name is $state", async ({ device, other, name, state, action, turnsOn }) => {
  const turned = renderControls({ [device]: state });

  await userEvent.click(screen.getByRole("button", { name: `Turn ${name} ${action}` }));

  expect(turned[device].mock.calls).toEqual([[turnsOn]]);
  expect(turned[other]).not.toHaveBeenCalled();
});

test("whoever does not take part can turn nothing on", () => {
  renderControls({ takesPart: false });

  expect(screen.getByRole("button", { name: "Turn microphone on" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Turn Camera on" })).toBeDisabled();
});

test("a tab that another one has replaced says so, in both languages, with its buttons disabled", async () => {
  renderControls({ takesPart: false, replaced: true });

  const note = screen.getByRole("status");
  expect(note).toHaveTextContent(/Another tab of this Seat takes part.*closed.*microphone and Camera off/);
  expect(screen.getByRole("button", { name: "Turn microphone on" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Turn Camera on" })).toBeDisabled();
  currentLanguage.choose("de");
  await vi.waitFor(() => expect(note).toHaveTextContent(/Ein anderer Tab dieses Platzes nimmt teil/));
});

test.each([
  { takesPart: false, replaced: false },
  { takesPart: true, replaced: false },
])("a tab with takesPart $takesPart that nobody replaced has no such note", (own) => {
  renderControls(own);

  expect(screen.queryByRole("status")).toBeNull();
});

test.each([
  { state: "refused", en: /Allow it for this page/, de: [/Erlaube es dieser Seite/, /Erlaube sie dieser Seite/] },
  { state: "missing", en: /finds no.*Connect one/, de: [/kein Mikrofon.*Schließe eines an/, /keine Kamera.*Schließe eine an/] },
  { state: "failed", en: /Close the other program/, de: [/Mikrofon liefert keinen Ton/, /Kamera liefert kein Bild/] },
] as const)("two devices that are $state are both reported in both languages, with what to change", async ({ state, en, de }) => {
  const turned = renderControls({ microphone: state, camera: state });

  const alerts = screen.getAllByRole("alert");
  expect(alerts).toHaveLength(2);
  alerts.forEach((alert) => expect(alert).toHaveTextContent(en));
  expect(alerts[0]).toHaveTextContent(/microphone/);
  expect(alerts[1]).toHaveTextContent(/camera/);
  currentLanguage.choose("de");
  await vi.waitFor(() => expect(alerts[0]).toHaveTextContent(de[0]));
  expect(alerts[1]).toHaveTextContent(de[1]);

  await userEvent.click(within(alerts[0]).getByRole("button", { name: "Hinweis schließen" }));

  expect(turned.microphone.mock.calls).toEqual([[false]]);
  expect(turned.camera).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Mikrofon einschalten" })).toHaveFocus();
});
