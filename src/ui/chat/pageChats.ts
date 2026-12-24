// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext } from "svelte";
import type { ChatPartner, MessageId } from "../../chat/chats";
import type { ChatsView } from "../../chat/chatsView";
import type { ChatControls } from "../../session/chatControls";
import type { Seat } from "../../table/game";
import { OpenedChat } from "./openedChat.svelte";

/**
 * What the page of one person knows and does about Chats. The values change while the page is open,
 * so a screen provides them as getters.
 */
export interface PageChats {
  readonly chats: ChatsView;
  /** Whether this is the Moderator's page, whose Chats with Players are all Moderator Chats. */
  readonly isModerator: boolean;
  /** Name the Chats with them. */
  readonly seats: readonly Pick<Seat, "id" | "playerName" | "handOvers">[];
  readonly opened: OpenedChat;
  /** While the screen shows something else in their place, so that nobody sees them. */
  readonly isHidden: boolean;
  readonly onwrite: (to: ChatPartner, text: string) => void;
  readonly onwriteagain: (id: MessageId) => void;
  readonly onread: (partner: ChatPartner) => void;
  /** For the table, which shows each Envelope between two Seats. */
  readonly onEnvelope: ChatControls["onEnvelope"];
}

/** For tests, which provide without a screen. */
export const pageChatsKey = Symbol("page chats");

/** Once per screen, for all components below it. */
export function providePageChats(page: Omit<PageChats, "opened">): void {
  // not spread, which would read the getters only once
  const opened = new OpenedChat();
  const provided: PageChats = Object.assign(page, { opened });
  setContext(pageChatsKey, provided);
}

export function pageChats(): PageChats {
  const page = getContext<PageChats | undefined>(pageChatsKey);
  if (page === undefined) {
    throw new Error("Chats need a screen above them that calls providePageChats().");
  }
  return page;
}
