// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen } from "@testing-library/svelte";
import { onTestFinished } from "vitest";

type Page = Pick<typeof screen, "getAllByRole">;

/** Opens it at its tab, unless it is open already. */
export async function openDrawer(title: string): Promise<void> {
  await open(new RegExp(`^${title}`));
}

/** Opens the menu at the top right, unless it is open already. */
export async function openTableMenu(page: Page = screen): Promise<void> {
  await open(/^(Menü|Menu)$/, page);
}

/** What stands on the openers of whatever is open, the drawers from left to right. */
export function openTabs(): (string | undefined)[] {
  return screen.queryAllByRole("button", { expanded: true })
    .map((tab) => tab.textContent?.trim());
}

export function useWindowOf(width: number): void {
  const usualWidth = window.innerWidth;
  window.innerWidth = width;
  onTestFinished(() => void (window.innerWidth = usualWidth));
}

/** The button that opens and closes something, not another one of the same name. */
export function openerNamed(name: RegExp, page: Page = screen): HTMLElement {
  const buttons = page.getAllByRole("button", { name });
  return buttons.find((button) => button.hasAttribute("aria-expanded"))!;
}

/** Without userEvent, so that it also works while the timers stand still. */
async function open(name: RegExp, page?: Page): Promise<void> {
  const opener = openerNamed(name, page);
  if (opener.getAttribute("aria-expanded") === "false") await fireEvent.click(opener);
}
