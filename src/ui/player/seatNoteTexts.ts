// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatNoteTexts = {
  add: {
    de: (playerName: string) => `Notiz für ${playerName} hinzufügen`,
    en: (playerName: string) => `Add a note for ${playerName}`,
  },
  title: {
    de: (playerName: string) => `Notiz für ${playerName}`,
    en: (playerName: string) => `Note for ${playerName}`,
  },
  remove: {
    de: (note: string) => `Notiz ${note} entfernen`,
    en: (note: string) => `Remove note ${note}`,
  },
  own: { de: "Neue Notiz", en: "New note" },
} satisfies Texts;
