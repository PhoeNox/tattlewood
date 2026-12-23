// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { islandRulebookWithRoles } from "../../content/testing/islandContent";
import islandRoleSet from "../../content/testing/islandRoleSet.yaml?raw";
import islandRulebook from "../../content/testing/islandRulebook.yaml?raw";
import { currentLanguage } from "../currentLanguage.svelte";
import GameChoice from "./GameChoice.svelte";

beforeEach(() => {
  localStorage.clear();
  currentLanguage.choose("en");
});

const onchoice = vi.fn();
const group = (name: "Role Set" | "Rulebook") => within(screen.getByRole("group", { name }));
const radio = (name: string) => screen.getByRole("radio", { name });

async function importInto(name: "Role Set" | "Rulebook", yaml: string) {
  const file = new File([yaml], "game.yaml");
  await userEvent.upload(group(name).getByLabelText("Import a file"), file);
  await group(name).findByText(/game\.yaml|has been imported/);
}

const otherRulebook = islandRulebook
  .replace("id: island-rules", "id: other-rules")
  .replace("en: Island rules", "en: Other rules");

test("imported files are chosen as a pair, with the recommended Rulebook preselected", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", otherRulebook);
  await importInto("Rulebook", islandRulebook);
  await importInto("Role Set", islandRoleSet);
  await userEvent.click(radio("Other rules"));
  expect(onchoice).toHaveBeenLastCalledWith(undefined);

  await userEvent.click(radio("Fog over the Island"));
  expect(radio("Island rules")).toBeChecked();
  expect(screen.getByText("Chosen: Fog over the Island with Island rules")).toBeVisible();

  await userEvent.click(radio("Other rules"));
  expect(screen.getByText("Chosen: Fog over the Island with Other rules")).toBeVisible();
  expect(onchoice).toHaveBeenLastCalledWith({
    roleSet: expect.objectContaining({ id: "fog-over-the-island" }) as unknown,
    rulebook: expect.objectContaining({ id: "other-rules" }) as unknown,
  });
});

test("a recommended Rulebook is preselected even if it is imported last", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", otherRulebook);
  await importInto("Role Set", islandRoleSet);
  await userEvent.click(radio("Other rules"));
  await userEvent.click(radio("Fog over the Island"));
  expect(radio("Other rules")).toBeChecked();

  await importInto("Rulebook", islandRulebook);

  expect(await screen.findByText("Chosen: Fog over the Island with Island rules")).toBeVisible();
  expect(radio("Island rules")).toBeChecked();

  await userEvent.click(screen.getByRole("button", { name: "Remove Fog over the Island" }));
  expect(radio("Island rules")).toBeChecked();
});

test("a list of Role ids is played with the Rulebook that knows its Roles", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", otherRulebook);
  await importInto("Rulebook", islandRulebookWithRoles);
  await importInto(
    "Role Set", '[{ "id": "_meta", "name": "Calm Sea", "firstNight": [] }, "net-mender"]');
  expect(screen.getByText(/^The Night Order in the file is not used/)).toBeVisible();

  await userEvent.click(radio("Calm Sea"));

  expect(radio("Island rules")).toBeChecked();
  expect(onchoice).toHaveBeenLastCalledWith({
    roleSet: expect.objectContaining({
      roles: [expect.objectContaining({ id: "net-mender", roleType: "resident" })],
    }) as unknown,
    rulebook: expect.objectContaining({ id: "island-rules" }) as unknown,
  });

  await userEvent.click(radio("Other rules"));
  expect(screen.getByText("Role “net-mender”")).toBeVisible();
});

test("a file imported in another tab appears", async () => {
  render(GameChoice, { onchoice });

  localStorage.setItem("tattlewood.rulebook.island-rules", islandRulebook);
  window.dispatchEvent(new StorageEvent("storage"));

  expect(await screen.findByRole("radio", { name: "Island rules" })).toBeVisible();
});

test("a Rulebook that lacks names cannot be chosen with the Role Set", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", islandRulebook);
  await importInto("Role Set", islandRoleSet.replaceAll("roleType: resident", "roleType: guest"));

  await userEvent.click(radio("Fog over the Island"));

  expect(screen.getByText("Role Type “guest”")).toBeVisible();
  expect(screen.queryByText(/^Chosen/)).toBeNull();
  expect(onchoice).toHaveBeenLastCalledWith(undefined);
});

test("an imported file is there on the next visit and can be removed", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", islandRulebook);

  cleanup();
  render(GameChoice, { onchoice });
  await userEvent.click(screen.getByRole("button", { name: "Remove Island rules" }));
  expect(screen.queryByRole("radio", { name: "Island rules" })).toBeNull();

  cleanup();
  render(GameChoice, { onchoice });
  expect(screen.queryByRole("radio", { name: "Island rules" })).toBeNull();
});

test("the errors of a file are shown with their lines in the chosen language", async () => {
  render(GameChoice, { onchoice });
  await importInto("Rulebook", "formatVersion: 1\nid: x\nname: X\nstartsWith: noon\n");

  const errors = within(group("Rulebook").getByRole("status")).getAllByRole("listitem")
    .map((item) => item.textContent.trim());
  expect(errors).toHaveLength(5);
  expect(errors[4]).toBe("Line 4: Expected one of: day, night.");
  expect(screen.queryByRole("radio", { name: "X" })).toBeNull();

  currentLanguage.choose("de");
  expect(await screen.findByText("Möglich ist hier nur: day, night.", { exact: false }))
    .toBeVisible();
});

test("HTML in a text is shown as plain text", async () => {
  const name = "<img src=x onerror=alert(1)><b>Bold</b>";
  render(GameChoice, { onchoice });

  await importInto("Rulebook", islandRulebook.replace("en: Island rules", `en: "${name}"`));

  expect(radio(name)).toBeVisible();
  expect(document.querySelector("img, b")).toBeNull();
});

test("a text without the chosen language is shown in the other one", async () => {
  render(GameChoice, { onchoice });

  await importInto("Rulebook", islandRulebook.replace("  en: Island rules\n", ""));

  expect(radio("Inselregeln")).toBeVisible();
});
