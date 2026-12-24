// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatPartner } from "../chat/chats";
import type { ChatsView } from "../chat/chatsView";
import type { Readable } from "./readable";

/** What a page knows of the Chats, and does in them. */
export interface ChatControls {
  readonly chats: Readable<ChatsView>;
  /** Changes nothing in a Chat that is locked. */
  readonly write: (to: ChatPartner, text: string) => void;
}
