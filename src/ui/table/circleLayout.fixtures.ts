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
export const lowTables: Readonly<Record<string, Size>> = {
  "1280x720 with notices": { width: 1196, height: 652 },
  "1280x720 with notices and a drawer": { width: 876, height: 652 },
  "1024x768 with a drawer": { width: 620, height: 752 },
  "1000x900 with a drawer": { width: 596, height: 884 },
  "911x512": { width: 827, height: 496 },
  "911x512 with a drawer": { width: 507, height: 496 },
  "911x512 with notices and a drawer": { width: 507, height: 444 },
};

export const everySeatCount = Array.from({ length: 20 }, (_, index) => index + 1);
const windows = Object.keys(tables) as Window[];
export const everyTable = everySeatCount
  .flatMap((seatCount) => windows.map((window) => ({ seatCount, window })));

export function layoutOf(seatCount: number, window: Window): CircleLayout {
  const { table, covered } = tables[window];
  return circleLayout(seatCount, table, covered);
}

/** Where the Seats of a rendered table stand, which has the size that testSetup.ts gives it. */
export function renderedPlaces(seatCount: number): readonly SeatPlace[] {
  const { clientWidth: width, clientHeight: height } = document.body;
  const table = { width, height };
  return circleLayout(seatCount, table, nothing).seats;
}
