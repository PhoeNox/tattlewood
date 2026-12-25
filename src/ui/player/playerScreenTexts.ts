// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const playerScreenTexts = {
  you: { de: "du", en: "you" },
  waitingForGame: { de: "Gleich geht es los", en: "The game begins soon" },
  clickCameTooLate: { de: "Dein Klick kam zu spät.", en: "Your click came too late." },
  chooseSeat: {
    de: "Klicke einen anderen Platz an, um eine Vermutung einzutragen, um ein Gespräch zu bitten oder zu schreiben.",
    en: "Click another Seat to note a Guess, ask for a Private Talk or write.",
  },
} satisfies Texts;
