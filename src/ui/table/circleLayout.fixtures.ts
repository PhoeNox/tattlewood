// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { circleLayout, type CircleLayout, type SeatPlace } from "./circleLayout";
import type { Size } from "./tableGeometry";

const nothing: Size = { width: 0, height: 0 };
export const controls: Size = { width: 182, height: 54 };

/** What the tabs and at most one drawer leave of a window, and what the controls cover of it. */
export const tables = {
  "1280x720": { table: { width: 1196, height: 704 }, covered: controls },
  "1280x720 with the right drawer": { table: { width: 876, height: 704 }, covered: nothing },
  "1920x1080": { table: { width: 1836, height: 1064 }, covered: controls },
};
type Window = keyof typeof tables;

/** Below the smallest supported window. */
const lowTables = {
  "911x512 with a drawer": { table: { width: 507, height: 496 }, covered: controls },
};
type LowWindow = keyof typeof lowTables;

/** Samples from one Seat to the most there can be. */
export const seatCounts = [1, 4, 7, 10, 13, 16, 20];
const windows = Object.keys(tables) as Window[];
const lowWindows = Object.keys(lowTables) as LowWindow[];
export const supportedTables = seatCounts
  .flatMap((seatCount) => windows.map((window) => ({ seatCount, window })));
export const tablesOfEverySize = seatCounts
  .flatMap((seatCount) => [...windows, ...lowWindows].map((window) => ({ seatCount, window })));

const layouts = new Map<string, CircleLayout>();

/** Computed once for each table, which takes most of the time of a test. */
export function layoutOf(seatCount: number, window: Window | LowWindow): CircleLayout {
  const key = `${seatCount} Seats in ${window}`;
  const known = layouts.get(key);
  if (known !== undefined) return known;
  const { table, covered } = { ...tables, ...lowTables }[window];
  const layout = circleLayout(seatCount, table, covered);
  layouts.set(key, layout);
  return layout;
}

/** Where the Seats of a rendered table stand, which has the size that testSetup.ts gives it. */
export function renderedPlaces(seatCount: number): readonly SeatPlace[] {
  const { clientWidth: width, clientHeight: height } = document.body;
  const table = { width, height };
  return circleLayout(seatCount, table, nothing).seats;
}
