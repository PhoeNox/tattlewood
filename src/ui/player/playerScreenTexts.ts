// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const playerScreenTexts = {
  you: { de: "du", en: "you" },
  waitingForGame: { de: "Gleich geht es los", en: "The game begins soon" },
  waitingAdvice: {
    de: "Die Spielleitung wählt das Spiel und teilt dann die Rollen aus.",
    en: "The Moderator chooses the game and then deals the Roles.",
  },
} satisfies Texts;
