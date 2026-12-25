// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { untrack } from "svelte";
import type { Phase } from "../../table/phase";
import type { OpenDrawers } from "../table/openDrawers.svelte";

/**
 * Opens the Night Order when the night falls, and returns the right side in the morning unless the
 * Moderator has asked for something else there, or has a drawer open at the left that took its room.
 * A drawer at the left that the Night Order took the room of comes back too, if no drawer was asked
 * to open or close since. A night that the page was loaded in did not fall here, so its morning
 * changes nothing.
 */
export function openNightOrderAtNightfall(
  opened: OpenDrawers, phaseKind: () => Phase["kind"] | undefined,
): void {
  let seen = untrack(phaseKind);
  /** What the sides showed, and how often a drawer had been asked for once the night had fallen. */
  let nightfall: {
    readonly earlier?: string; readonly covered?: string; readonly timesAsked: number;
  } | undefined;

  $effect(() => {
    const kind = phaseKind();
    untrack(() => {
      if (kind === "night" && seen !== "night") fall();
      else if (kind === "day" && seen === "night") rise();
      seen = kind;
    });
  });

  function fall() {
    // the drawer for dealing is gone once the Roles are shown, so it is not one to return to
    const earlier = opened.right === "deal" ? undefined : opened.right;
    const left = opened.left;
    opened.open("right", "night");
    const covered = opened.left === undefined ? left : undefined;
    nightfall = { earlier, covered, timesAsked: opened.timesAsked };
  }

  function rise() {
    if (nightfall === undefined) return;
    if (opened.right === undefined && opened.left !== undefined) return;
    const { earlier, covered, timesAsked } = nightfall;
    // first, so that the right side has the last word where there is room for one drawer only
    if (covered !== undefined && opened.timesAsked === timesAsked) opened.open("left", covered);
    if (opened.askedFor("right") !== "night") return;
    if (earlier === undefined) opened.close("right");
    else opened.open("right", earlier);
  }
}
