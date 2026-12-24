// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatPartner } from "../../chat/chats";

/** Which Chat of a screen is unfolded, never more than one. */
export class OpenedChat {
  partner = $state<ChatPartner>();
  /** The Chat whose field is to take the focus. */
  toWrite = $state<ChatPartner>();

  write(partner: ChatPartner) {
    this.partner = partner;
    this.toWrite = partner;
  }

  fold(partner: ChatPartner, isOpen: boolean) {
    if (isOpen) this.partner = partner;
    // another one may have been unfolded in its place meanwhile
    else if (this.partner === partner) this.partner = undefined;
  }
}
