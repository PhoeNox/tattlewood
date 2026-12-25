// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const ownSeatHintsTexts = {
  waiting: {
    de: "Die Spielleitung wählt das Spiel und teilt dann die Rollen aus.",
    en: "The Moderator chooses the game and then deals the Roles.",
  },
  chooseDisc: {
    de: "Klicke eine Scheibe an, um eine Vermutung zu notieren, und deine eigene für einen Bluff.",
    en: "Click a disc to note a Guess, and your own to note a Bluff.",
  },
  choosePicture: {
    de: "Klicke das Bild eines anderen Platzes an, wenn du um ein Gespräch bitten oder schreiben willst.",
    en: "Click someone's picture to ask for a Private Talk or write.",
  },
} satisfies Texts;
