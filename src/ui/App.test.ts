// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { createRoomIdentity, writeInvitation } from "../connection/invitation";
import { fakeLocks } from "../session/fakeLocks.fixtures";
import App from "./App.svelte";
import { openTableMenu } from "./table/drawers.fixtures";

const german = "Ein Tisch für Spiele mit geheimen Rollen";
const english = "A table for games of hidden roles";

class UnreachableWebSocket extends EventTarget {
  close() {}
}

beforeEach(() => {
  vi.stubGlobal("WebSocket", UnreachableWebSocket);
  Object.defineProperty(navigator, "locks", { value: fakeLocks(), configurable: true });
  localStorage.clear();
  location.hash = "";
});

function visitWithBrowserLanguages(...languages: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
  render(App);
}

test.each([
  { browser: ["de-AT", "en"], shown: german, documentLanguage: "de" },
  { browser: ["en-GB", "de"], shown: english, documentLanguage: "en" },
  { browser: ["fr", "de"], shown: german, documentLanguage: "de" },
  { browser: ["fr"], shown: english, documentLanguage: "en" },
])("a browser set to $browser shows $documentLanguage", ({ browser, shown, documentLanguage }) => {
  visitWithBrowserLanguages(...browser);

  expect(screen.getByRole("heading", { name: "Tattlewood" })).toBeVisible();
  expect(screen.getByText(shown)).toBeVisible();
  expect(document.documentElement.lang).toBe(documentLanguage);
});

test("a language chosen on the page is kept for the next visit", async () => {
  visitWithBrowserLanguages("de");
  const englishButton = screen.getByRole("button", { name: "English" });
  await userEvent.click(englishButton);
  expect(screen.getByText(english)).toBeVisible();
  expect(englishButton).toHaveAttribute("aria-pressed", "true");
  expect(document.documentElement.lang).toBe("en");

  cleanup();
  visitWithBrowserLanguages("de");

  expect(screen.getByText(english)).toBeVisible();
});

test("an unknown remembered language gives way to the language of the browser", () => {
  localStorage.setItem("tattlewood.language", "tlh");

  visitWithBrowserLanguages("de");

  expect(screen.getByText(german)).toBeVisible();
});

test("a Moderator keeps the Room while opening its Invitation", async () => {
  visitWithBrowserLanguages("en");
  await userEvent.click(screen.getByRole("button", { name: "Open a Room" }));
  const invitation = (await screen.findByLabelText<HTMLInputElement>("Invitation")).value;

  const followed = new Promise((resolve) => addEventListener("hashchange", resolve, { once: true }));
  location.href = invitation;
  await followed;

  expect(screen.getByLabelText("Invitation")).toHaveValue(invitation);

  location.href = writeInvitation(createRoomIdentity(), location.href);
  expect(await screen.findByLabelText("Your name")).toBeVisible();
});

test("a Moderator who comes back continues the Room with the same Invitation", async () => {
  visitWithBrowserLanguages("en");
  await userEvent.click(screen.getByRole("button", { name: "Open a Room" }));
  const invitation = (await screen.findByLabelText<HTMLInputElement>("Invitation")).value;

  cleanup();
  visitWithBrowserLanguages("en");

  expect(await screen.findByLabelText("Invitation")).toHaveValue(invitation);
});

const otherTab = "This Room is already open in another tab";

function openTab() {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["en"]);
  const { container, unmount } = render(App);
  return { ...within(container), unmount };
}

test("a second tab leaves the Room to the first and takes it over once the first is closed", async () => {
  const first = openTab();
  await userEvent.click(first.getByRole("button", { name: "Open a Room" }));
  const invitation = (await first.findByLabelText<HTMLInputElement>("Invitation")).value;
  const stored = Object.entries(localStorage);

  const second = openTab();

  expect(await second.findByRole("heading", { name: otherTab })).toBeVisible();
  expect(second.queryByLabelText("Invitation")).toBeNull();
  expect(Object.entries(localStorage)).toEqual(stored);

  first.unmount();

  expect(await second.findByLabelText("Invitation")).toHaveValue(invitation);
});

test("opening a Room while another tab hosts one waits for that Room", async () => {
  const first = openTab();
  const second = openTab();
  await userEvent.click(first.getByRole("button", { name: "Open a Room" }));
  const invitation = (await first.findByLabelText<HTMLInputElement>("Invitation")).value;
  const stored = Object.entries(localStorage);

  await userEvent.click(second.getByRole("button", { name: "Open a Room" }));

  expect(await second.findByRole("heading", { name: otherTab })).toBeVisible();
  expect(Object.entries(localStorage)).toEqual(stored);

  first.unmount();

  expect(await second.findByLabelText("Invitation")).toHaveValue(invitation);
});

test("a Moderator who leaves the Room for good can open a new one with a new Invitation", async () => {
  const first = openTab();
  await userEvent.click(first.getByRole("button", { name: "Open a Room" }));
  const invitation = (await first.findByLabelText<HTMLInputElement>("Invitation")).value;
  const followed = new Promise((resolve) => addEventListener("hashchange", resolve, { once: true }));
  location.href = invitation;
  await followed;
  const second = openTab();
  await second.findByRole("heading", { name: otherTab });

  await openTableMenu(first);
  await userEvent.click(first.getByRole("button", { name: "Leave the Room" }));
  expect(first.getByRole("button", { name: "Stay in the Room" })).toHaveFocus();
  await userEvent.click(first.getByRole("button", { name: "Stay in the Room" }));
  expect(first.getByLabelText("Invitation")).toHaveValue(invitation);
  await userEvent.click(first.getByRole("button", { name: "Leave the Room" }));
  await userEvent.click(first.getByRole("button", { name: "Leave for good" }));

  expect(await first.findByRole("button", { name: "Open a Room" })).toBeVisible();
  expect(location.hash).toBe("");
  expect(Object.keys(localStorage).filter((key) => key !== "tattlewood.language")).toEqual([]);
  expect(await second.findByRole("button", { name: "Open a Room" })).toBeVisible();

  await userEvent.click(first.getByRole("button", { name: "Open a Room" }));
  const newInvitation = (await first.findByLabelText<HTMLInputElement>("Invitation")).value;
  expect(newInvitation).not.toBe(invitation);
});

test("an Invitation opened in the same tab leads to joining, a damaged one to advice", async () => {
  visitWithBrowserLanguages("en");
  const invitation = writeInvitation(createRoomIdentity(), location.href);

  location.href = invitation;
  expect(await screen.findByLabelText("Your name")).toBeVisible();

  location.href = invitation.slice(0, -1);
  expect(await screen.findByText("This Invitation is incomplete")).toBeVisible();
});
