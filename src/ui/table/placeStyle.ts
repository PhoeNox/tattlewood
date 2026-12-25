// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatPlace } from "./circleLayout";
import type { Box, Point } from "./tableGeometry";
import type { TipSide } from "./tipTrigger.svelte";

/** Only a Seat has room for notes in its picture. */
export type PicturePlace = Pick<SeatPlace, "picture" | "free" | "nameAt">
  & Partial<Pick<SeatPlace, "freeBesideNotes">>;

/** Of the one picture whose menu is open. */
export const menuAnchor = "--picture-with-menu";

export function pointStyle({ left, top }: Point): string {
  return `left: ${left}px; top: ${top}px`;
}

export function boxStyle(box: Box): string {
  return `${pointStyle(box)}; width: ${box.width}px; height: ${box.height}px`;
}

/** As seen from the corner of the other box, for what stands in that. */
export function within(box: Box, outer: Box): Box {
  return { ...box, left: box.left - outer.left, top: box.top - outer.top };
}

/** Tells the Camera frame where in its picture nothing else lies, and how its symbols fit there. */
export function freeStyle({ free, freeBesideNotes, picture }: PicturePlace): string {
  const usual = `--covered: ${edgesAround(free, picture)}; --symbol-flow: ${flowIn(free)}`;
  if (freeBesideNotes === undefined) return usual;
  const covered = edgesAround(freeBesideNotes, picture);
  const flow = flowIn(freeBesideNotes);
  return `${usual}; --covered-beside-notes: ${covered}; --symbol-flow-beside-notes: ${flow}`;
}

function edgesAround(free: Box, picture: Box): string {
  const { left, top } = within(free, picture);
  const right = picture.width - left - free.width;
  const bottom = picture.height - top - free.height;
  // rounding can make one of them negative, which would make all of them invalid
  return [top, right, bottom, left].map((edge) => `${Math.max(0, edge)}px`).join(" ");
}

function flowIn({ width, height }: Box): string {
  return width > height ? "column" : "row";
}

/** Where what opens at the Seat has room. */
export function sideTowardsMiddle({ innerSide: { from, align } }: SeatPlace): TipSide {
  if (from === "middle") return align === "left" ? "right" : "left";
  return from === "top" ? "bottom" : "top";
}
