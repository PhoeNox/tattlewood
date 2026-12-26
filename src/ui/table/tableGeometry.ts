// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly left: number;
  readonly top: number;
}

/** By its top left corner. */
export interface Box extends Point, Size {}

export interface Position {
  readonly x: number;
  readonly y: number;
}

/** Of the length 1. */
export type Direction = Position;

/** By its middle, unlike a Box. */
export interface Rectangle extends Position, Size {}

export interface Disc extends Position {
  readonly radius: number;
}

/** Without a size where the edges have passed each other. */
export function between(left: number, right: number, top: number, bottom: number): Rectangle {
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** In degrees from the direction towards the middle of the table, both ways in turn. */
export const turnsFromInwards = Array.from({ length: 41 }, (_, index) =>
  (index % 2 === 0 ? 5 : -5) * Math.ceil(index / 2));

export function turned({ x, y }: Direction, degrees: number): Direction {
  const radians = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export function along(from: Position, direction: Direction, by: number): Position {
  return { x: from.x + direction.x * by, y: from.y + direction.y * by };
}

/** From the middle of something of this size to its edge. */
export function reachOf({ width, height }: Size, direction: Direction): number {
  return Math.min(width / 2 / Math.abs(direction.x), height / 2 / Math.abs(direction.y));
}

export function distance(a: Position, b: Position): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function overlap(a: Rectangle, b: Rectangle, gap: number): boolean {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
    && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap;
}

export function touches(disc: Disc, { x, y, width, height }: Rectangle, gap = 0): boolean {
  const beside = Math.max(Math.abs(disc.x - x) - width / 2, 0);
  const above = Math.max(Math.abs(disc.y - y) - height / 2, 0);
  return Math.hypot(beside, above) < disc.radius + gap;
}

export function squareAround({ x, y, radius }: Disc): Rectangle {
  return { x, y, width: 2 * radius, height: 2 * radius };
}

export function boxOf({ x, y, width, height }: Rectangle): Box {
  return { left: x - width / 2, top: y - height / 2, width, height };
}
