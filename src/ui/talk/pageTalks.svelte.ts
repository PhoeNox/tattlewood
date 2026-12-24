// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext } from "svelte";
import { fromStore } from "svelte/store";
import type { MediaMesh } from "../../media/mesh";
import type { TalkControls } from "../../session/talkControls";
import type { PersonId } from "../../table/person";
import { withoutConnection } from "../../talk/directConnection";
import type { TalksView } from "../../talk/talksView";
import type { NamedSeat } from "./personName";

/** What a screen has to say about its page, because the session does not know it. */
interface TalksPage {
  /** Whose page it is; nobody's until the Player has a Seat. */
  readonly ownPerson?: PersonId;
  readonly seats: readonly NamedSeat[];
}

/**
 * What the page of one person knows and does about Private Talks. The values change while the page
 * is open.
 */
export interface PageTalks extends TalksPage, Omit<TalkControls, "talks"> {
  readonly talks: TalksView;
  /** Who takes part, but could not be heard or seen in a talk with this person. */
  readonly withoutDirectConnection: readonly PersonId[];
}

interface TalksSession extends TalkControls {
  readonly mesh: MediaMesh;
}

/** For tests, which provide without a screen. */
export const pageTalksKey = Symbol("page talks");

/** Once per screen, for all components below it. */
export function providePageTalks(page: () => TalksPage & { readonly session: TalksSession }): void {
  const { session, ownPerson, seats } = $derived(page());
  const talks = $derived(fromStore(session.talks));
  const others = $derived(fromStore(session.mesh.others));
  const provided: PageTalks = {
    get talks() { return talks.current; },
    get talk() { return session.talk; },
    get withoutDirectConnection() { return withoutConnection(others.current); },
    get ownPerson() { return ownPerson; },
    get seats() { return seats; },
  };
  setContext(pageTalksKey, provided);
}

export function pageTalks(): PageTalks {
  const page = getContext<PageTalks | undefined>(pageTalksKey);
  if (page === undefined) {
    throw new Error("Private Talks need a screen above them that calls providePageTalks().");
  }
  return page;
}
