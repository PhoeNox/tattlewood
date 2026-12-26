// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { circleLayout, type CircleLayout, type SeatPlace } from "./circleLayout";
import type { Size } from "./tableGeometry";

const nothing: Size = { width: 0, height: 0 };
export const controls: Size = { width: 130, height: 54 };

/** What the tabs and at most one drawer leave of a window, and what the controls cover of it. */
export const tables = {
  "1280x720": { table: { width: 1196, height: 704 }, covered: controls },
  "1280x720 with the left drawer": { table: { width: 876, height: 704 }, covered: controls },
  "1280x720 with the right drawer": { table: { width: 876, height: 704 }, covered: nothing },
  "1366x768": { table: { width: 1282, height: 752 }, covered: controls },
  "1024x768": { table: { width: 940, height: 752 }, covered: controls },
  "1600x900": { table: { width: 1516, height: 884 }, covered: controls },
  "1600x900 with the left drawer": { table: { width: 1196, height: 884 }, covered: controls },
  "2560x1440": { table: { width: 2476, height: 1424 }, covered: controls },
  "1920x1080": { table: { width: 1836, height: 1064 }, covered: controls },
  "1920x1080 with the left drawer": { table: { width: 1516, height: 1064 }, covered: controls },
  "1920x1080 with the right drawer": { table: { width: 1516, height: 1064 }, covered: nothing },
};
type Window = keyof typeof tables;

/** Below the smallest supported window, or with less height because notices take some of it. */
const lowTables = {
  "1280x720 with notices": { table: { width: 1196, height: 652 }, covered: controls },
  "1280x720 with notices and a drawer": { table: { width: 876, height: 652 }, covered: controls },
  "1024x768 with a drawer": { table: { width: 620, height: 752 }, covered: controls },
  "1000x900 with a drawer": { table: { width: 596, height: 884 }, covered: controls },
  "911x512": { table: { width: 827, height: 496 }, covered: controls },
  "911x512 with a drawer": { table: { width: 507, height: 496 }, covered: controls },
  "911x512 with notices and a drawer": { table: { width: 507, height: 444 }, covered: controls },
};
type LowWindow = keyof typeof lowTables;

export const everySeatCount = Array.from({ length: 20 }, (_, index) => index + 1);
const windows = Object.keys(tables) as Window[];
const lowWindows = Object.keys(lowTables) as LowWindow[];
export const everyTable = everySeatCount
  .flatMap((seatCount) => windows.map((window) => ({ seatCount, window })));
export const tablesOfEverySize = everySeatCount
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
