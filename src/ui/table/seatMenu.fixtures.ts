// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import type { UserEvent } from "@testing-library/user-event";

/** The button that opens the menu. The Moderator's own stands outside the circle. */
export function pictureOf(playerName: string): HTMLElement {
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  return circle.getByRole("button", { name: new RegExp(`^${playerName}`) });
}

/** Not the Chat with this person, which has the same name. */
export function shownMenu(name: string): HTMLElement | undefined {
  return screen.queryAllByRole("region", { name }).find((region) => region.hasAttribute("popover"));
}

/** Opens it, unless it is open already. */
export async function openSeatMenu(user: UserEvent, playerName: string) {
  if (shownMenu(playerName) === undefined) await user.click(pictureOf(playerName));
  return within(shownMenu(playerName)!);
}

/** At what the Moderator finds under "More", unless the menu shows that already. */
export async function openSeatDetails(user: UserEvent, playerName: string) {
  const menu = await openSeatMenu(user, playerName);
  const more = menu.queryByRole("button", { name: "More" });
  if (more !== null) await user.click(more);
  return menu;
}
