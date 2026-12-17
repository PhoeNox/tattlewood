// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import StartScreen from "./StartScreen.svelte";

test("a Moderator is told who sees their IP address before opening a Room", () => {
  render(StartScreen, { onopenroom: () => {} });

  expect(screen.getByText(/If you open a Room, the Players can see your IP address/)).toBeVisible();
  expect(screen.getByText(/relays .* see it/)).toBeVisible();
});
