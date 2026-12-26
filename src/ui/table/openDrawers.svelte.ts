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
  readonly #shown: Partial<Record<DrawerSide, string>> = $state({});
  readonly #asked: Partial<Record<DrawerSide, string>> = {};
  #timesAsked = 0;

  get left(): string | undefined {
    return this.#shown.left;
  }

  get right(): string | undefined {
    return this.#shown.right;
  }

  /**
   * What the side was last asked to show, by hand or by code. Unlike `left` and `right` it stays
   * when a drawer gives way to one at the other side.
   */
  askedFor(side: DrawerSide): string | undefined {
    return this.#asked[side];
  }

  /** How often a drawer was asked to open or close, by hand or by code. */
  get timesAsked(): number {
    return this.#timesAsked;
  }

  toggle(side: DrawerSide, id: string) {
    if (this[side] === id) this.close(side);
    else this.open(side, id);
  }

  close(side: DrawerSide) {
    this.#timesAsked++;
    this.#shown[side] = this.#asked[side] = undefined;
  }

  open(side: DrawerSide, id: string) {
    this.#timesAsked++;
    this.#shown[side] = this.#asked[side] = id;
    if (hasRoomForBoth()) return;
    const otherSide = side === "left" ? "right" : "left";
    this.#shown[otherSide] = undefined;
  }
}

function hasRoomForBoth(): boolean {
  return window.innerWidth - 2 * drawerWidth >= leastTableWidth;
}
