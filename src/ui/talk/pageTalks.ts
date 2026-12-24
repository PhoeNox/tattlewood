// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext } from "svelte";
import type { PersonId } from "../../table/person";
import type { TalkAction } from "../../talk/talkAction";
import type { TalksView } from "../../talk/talksView";
import type { NamedSeat } from "./personName";

/**
 * What the page of one person knows and does about Private Talks. The values change while the page
 * is open, so a screen provides them as getters.
 */
export interface PageTalks {
  readonly talks: TalksView;
  /** Whose page it is; nobody's until the Player has a Seat. */
  readonly ownPerson?: PersonId;
  readonly seats: readonly NamedSeat[];
  /** Who takes part, but could not be heard or seen in a talk with this person. */
  readonly withoutDirectConnection: readonly PersonId[];
  readonly ontalk: (action: TalkAction) => void;
}

/** For tests, which provide without a screen. */
export const pageTalksKey = Symbol("page talks");

/** Once per screen, for all components below it. */
export function providePageTalks(page: PageTalks): void {
  setContext(pageTalksKey, page);
}

export function pageTalks(): PageTalks {
  const page = getContext<PageTalks | undefined>(pageTalksKey);
  if (page === undefined) {
    throw new Error("Private Talks need a screen above them that calls providePageTalks().");
  }
  return page;
}
