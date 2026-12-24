// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext } from "svelte";
import { fromStore } from "svelte/store";
import type { ChatsView } from "../../chat/chatsView";
import type { ChatControls } from "../../session/chatControls";
import type { Seat } from "../../table/game";
import { OpenedChat } from "./openedChat.svelte";

/** What a screen has to say about its page, because the session does not know it. */
interface ChatsPage {
  /** Whether this is the Moderator's page, whose Chats with Players are all Moderator Chats. */
  readonly isModerator: boolean;
  /** Name the Chats with them. */
  readonly seats: readonly Pick<Seat, "id" | "playerName" | "handOvers">[];
  /** While the screen shows something else in their place, so that nobody sees them. */
  readonly isHidden: boolean;
}

/**
 * What the page of one person knows and does about Chats. The values change while the page is open.
 */
export interface PageChats extends ChatsPage, Omit<ChatControls, "chats"> {
  readonly chats: ChatsView;
  readonly opened: OpenedChat;
}

/** For tests, which provide without a screen. */
export const pageChatsKey = Symbol("page chats");

/** Once per screen, for all components below it. */
export function providePageChats(page: () => ChatsPage & { readonly session: ChatControls }): void {
  const { session, isModerator, seats, isHidden } = $derived(page());
  const chats = $derived(fromStore(session.chats));
  const provided: PageChats = {
    opened: new OpenedChat(),
    get chats() { return chats.current; },
    get write() { return session.write; },
    get writeAgain() { return session.writeAgain; },
    get markRead() { return session.markRead; },
    get onEnvelope() { return session.onEnvelope; },
    get isModerator() { return isModerator; },
    get seats() { return seats; },
    get isHidden() { return isHidden; },
  };
  setContext(pageChatsKey, provided);
}

export function pageChats(): PageChats {
  const page = getContext<PageChats | undefined>(pageChatsKey);
  if (page === undefined) {
    throw new Error("Chats need a screen above them that calls providePageChats().");
  }
  return page;
}
