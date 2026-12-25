// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";

/** The disc of the Seat of this Player, which is a button. */
export function discOf(playerName: string): HTMLElement {
  const name = new RegExp(`^Role of ${playerName}`);
  return screen.getByRole("button", { name });
}

/** What the discs tell during a Vote, from the first Seat on. */
export function votesShown(): (string | null)[] {
  return screen.queryAllByRole("button", { name: /^Vote of / })
    .map((disc) => disc.getAttribute("aria-label"));
}
