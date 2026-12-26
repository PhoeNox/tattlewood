// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatPartner, Envelope, MessageId } from "../chat/chats";
import type { ChatsView } from "../chat/chatsView";
import type { Limit } from "../shared/allowance";
import type { Readable } from "../shared/readable";

/**
 * How much a Seat may write, so that a changed page cannot flood the others. Each page that takes
 * messages enforces it for those that come to it, whatever Chats they are for.
 */
export const CHAT_LIMIT: Limit = { uses: 10, milliseconds: 10_000 };

/** What a page knows of the Chats, and does in them. */
export interface ChatControls {
  readonly chats: Readable<ChatsView>;
  /** Changes nothing in a Chat that is locked. */
  readonly write: (to: ChatPartner, text: string) => void;
  /** Sends a message that was not delivered once more; changes nothing in a locked Chat. */
  readonly writeAgain: (id: MessageId) => void;
  /** To be called while the Chat is looked at, so that none of it counts as unread. */
  readonly markRead: (partner: ChatPartner) => void;
  /**
   * Tells of each Envelope from now on, until the returned function is called. Nothing is told of
   * the earlier ones.
   */
  readonly onEnvelope: (listener: (envelope: Envelope) => void) => () => void;
}
