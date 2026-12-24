// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { nothingOfTalks } from "../../talk/talksView";
import { pageTalksKey, type PageTalks } from "./pageTalks";

/** For components rendered without their screen; no Private Talks unless the test names some. */
export function contextOfTalks(page: Partial<PageTalks> = {}): Map<symbol, PageTalks> {
  const provided: PageTalks = {
    talks: nothingOfTalks, seats: [], withoutDirectConnection: [], ontalk: () => {}, ...page,
  };
  return new Map([[pageTalksKey, provided]]);
}
