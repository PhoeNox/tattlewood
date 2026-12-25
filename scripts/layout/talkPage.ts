// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { waitForWindow, type Size, type WindowSize } from "./openScreen";
import { overlayFaults } from "./talkFaults";
import { openTalkScreen, showTalk } from "./talkScreen";

/** One talk at one size of the overlay, in one window. */
interface Job {
  readonly window: WindowSize;
  readonly people: number;
  readonly isSmall: boolean;
  /** Forced upon the table area one after the other; without any it is as the window gives it. */
  readonly tableAreas?: readonly Size[];
}

interface Finding {
  readonly tableArea?: Size;
  readonly faults: readonly string[];
}

await openTalkScreen();

/** Asked by check.js for each job. Once the window has its size, all else is laid out at once. */
export async function check({ window, people, isSmall, tableAreas }: Job): Promise<Finding[]> {
  await waitForWindow(window);
  const overlay = showTalk(people, isSmall);
  if (tableAreas === undefined) return [{ faults: overlayFaults(overlay, isSmall) }];
  const main = overlay.closest("main")!;
  // Takes most of the time to lay out, and the overlay does not depend on how large it is.
  const circle = main.querySelector("ol")!.parentElement!;
  circle.style.display = "none";
  const findings = tableAreas.map((tableArea) => {
    main.style.width = `${tableArea.width}px`;
    main.style.height = `${tableArea.height}px`;
    return { tableArea, faults: overlayFaults(overlay, isSmall) };
  });
  main.style.width = main.style.height = circle.style.display = "";
  return findings;
}
