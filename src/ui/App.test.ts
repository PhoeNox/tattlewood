// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import App from "./App.svelte";

const german = "Ein Tisch für Spiele mit geheimen Rollen";
const english = "A table for games of hidden roles";

beforeEach(() => {
  localStorage.clear();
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
