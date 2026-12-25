// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Box, Point } from "./circleLayout";

export function pointStyle({ left, top }: Point): string {
  return `left: ${left}px; top: ${top}px`;
}

export function boxStyle(box: Box): string {
  return `${pointStyle(box)}; width: ${box.width}px; height: ${box.height}px`;
}

/** Tells the Camera frame where in its picture nothing else lies. */
export function freeStyle(free: Box, picture: Box): string {
  const top = free.top - picture.top;
  const left = free.left - picture.left;
  const right = picture.width - left - free.width;
  const bottom = picture.height - top - free.height;
  // rounding can make one of them negative, which would make all of them invalid
  const edges = [top, right, bottom, left].map((edge) => `${Math.max(0, edge)}px`);
  return `--covered: ${edges.join(" ")}`;
}
