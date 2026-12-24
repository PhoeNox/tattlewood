// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Envelope } from "../chat/chats";
import type { ChatControls } from "./chatControls";

/** Tells of each Envelope whoever listens at that moment, and keeps none for later. */
export function openEnvelopes() {
  const listeners = new Set<(envelope: Envelope) => void>();
  const onEnvelope: ChatControls["onEnvelope"] = (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const show = (envelope: Envelope) => listeners.forEach((listener) => listener(envelope));
  return { onEnvelope, show };
}
