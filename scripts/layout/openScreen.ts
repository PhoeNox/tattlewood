// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { currentLanguage } from "../../src/ui/currentLanguage.svelte";
import "../../src/ui/fonts/fonts.css";
import "../../src/ui/base.css";

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface WindowSize extends Size {
  /** Physical pixels for each CSS pixel. */
  readonly scale: number;
}

/** What every screen needs before it is laid out. German has the longest texts. */
export async function prepareScreen(): Promise<void> {
  const fontsLoaded = [...document.fonts].map((font) => font.load());
  await Promise.all(fontsLoaded);
  currentLanguage.choose("de");
}

/** Looks again and again, because a change of scale would not come with an event of its own. */
export async function waitForWindow({ width, height, scale }: WindowSize): Promise<void> {
  while (innerWidth !== width || innerHeight !== height || devicePixelRatio !== scale) {
    await new Promise((resolve) => setTimeout(resolve));
  }
}
