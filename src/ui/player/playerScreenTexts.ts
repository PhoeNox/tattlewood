// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const playerScreenTexts = {
  you: { de: "du", en: "you" },
  waitingForGame: { de: "Gleich geht es los", en: "The game begins soon" },
  clickCameTooLate: { de: "Dein Klick kam zu spät.", en: "Your click came too late." },
  chooseDisc: {
    de: "Klicke eine Scheibe an, um eine Vermutung zu notieren, und deine eigene für einen Bluff.",
    en: "Click a disc to note a Guess, and your own to note a Bluff.",
  },
  chooseSeat: {
    de: "Klicke das Bild eines anderen Platzes an, wenn du um ein Gespräch bitten oder schreiben willst.",
    en: "Click someone's picture to ask for a Private Talk or write.",
  },
} satisfies Texts;
