// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import App from "./App.svelte";

test("a browser that blocks storage shows the page with a notice", async () => {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  });

  render(App);
  expect(screen.getByRole("heading", { name: "Tattlewood" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Deutsch" }));

  expect(screen.getByRole("status")).toHaveTextContent("Dein Browser speichert nichts");
});
