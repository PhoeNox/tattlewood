// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export type DrawerSide = "left" | "right";

/** In pixels, as is the least that two open drawers have to leave to the table. */
export const drawerWidth = 320;
const leastTableWidth = 860;

/**
 * Which drawers of the table are open, by their ids, at most one per side. Only this page knows,
 * and only until it is reloaded.
 */
export class OpenDrawers {
  left = $state<string>();
  right = $state<string>();

  toggle(side: DrawerSide, id: string) {
    if (this[side] === id) this[side] = undefined;
    else this.open(side, id);
  }

  open(side: DrawerSide, id: string) {
    this[side] = id;
    if (hasRoomForBoth()) return;
    const otherSide = side === "left" ? "right" : "left";
    this[otherSide] = undefined;
  }
}

function hasRoomForBoth(): boolean {
  return window.innerWidth - 2 * drawerWidth >= leastTableWidth;
}
