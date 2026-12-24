// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatsView } from "../../chat/chatsView";
import { OpenedChat } from "./openedChat.svelte";
import { pageChatsKey, type PageChats } from "./pageChats.svelte";

const emptyPublicChat: ChatsView = {
  own: [{ partner: "table", messages: [], unread: 0 }], readAlong: [],
};

/** For components rendered without their screen; an empty Public Chat unless the test has more. */
export function contextOfChats(page: Partial<PageChats> = {}): Map<symbol, PageChats> {
  const provided: PageChats = {
    chats: emptyPublicChat,
    isModerator: false,
    seats: [],
    opened: new OpenedChat(),
    isHidden: false,
    write: () => {},
    writeAgain: () => {},
    markRead: () => {},
    onEnvelope: () => () => {},
    ...page,
  };
  return new Map([[pageChatsKey, provided]]);
}
