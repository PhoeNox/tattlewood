// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatNotesTexts = {
  guess: { de: "Deine Vermutung", en: "Your Guess" },
  noGuess: { de: "keine", en: "none" },
  note: { de: "Deine Notiz", en: "Your note" },
  notePlaceholder: {
    de: (playerName: string) => `Was hat ${playerName} behauptet?`,
    en: (playerName: string) => `What did ${playerName} claim?`,
  },
  onlyHere: { de: "Beides bleibt in deinem Browser.", en: "Both stay in your browser." },
  chooseSeat: {
    de: "Klicke einen Platz an, um eine Vermutung oder Notiz einzutragen.",
    en: "Click a Seat to note a Guess or a note.",
  },
  guessOnSeat: {
    de: (roleName: string) => `${roleName}?`,
    en: (roleName: string) => `${roleName}?`,
  },
  hasNote: { de: "Notiz", en: "note" },
} satisfies Texts;
