// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { prepareScreen, waitForWindow, type WindowSize } from "./openScreen";
import { tableFaults } from "./tableFaults";
import { showTable, type Viewer } from "./tableScreen";

/** One table in one window. */
interface Job {
  readonly window: WindowSize;
  readonly seatCount: number;
  readonly viewer: Viewer;
  readonly drawer?: "left" | "right";
}

/** The others see the same at the Seats and differ only in the middle. */
const viewersOpeningSeats: ReadonlySet<Viewer> = new Set([
  "moderator", "moderator by day", "player", "player by night",
]);

await prepareScreen();

/** Asked by check.js for each job. */
export async function check(
  { window, seatCount, viewer, drawer }: Job,
): Promise<{ faults: string[] }[]> {
  await waitForWindow(window);
  // another Seat with each number of Seats, so that the Pointer is seen all around the table
  const pointerPlace = Math.floor(seatCount / 3);
  const hideTable = showTable(viewer, seatCount, drawer, pointerPlace);
  await afterLayout();
  const opensSeats = viewersOpeningSeats.has(viewer);
  const hasWinner = viewer.endsWith("with a winner");
  const faults = tableFaults({ opensSeats, hasWinner });
  await hideTable();
  return [{ faults }];
}

/** The table is told of its new size only after the browser has laid it out. */
function afterLayout(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}
