// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const gameEndTexts = {
  title: { de: "Spielende", en: "End of the game" },
  winner: { de: "Siegerteam", en: "Winning Team" },
  noWinner: { de: "noch keins", en: "none yet" },
  winnerAdvice: {
    de: "Alle sehen das Siegerteam, sobald du es einträgst.",
    en: "Everyone sees the winning Team as soon as you enter it.",
  },
  revealEverything: { de: "Alle Rollen zeigen", en: "Show all Roles" },
  revealAdvice: {
    de: "Dann sehen alle die wahre Rolle, eine abweichend geglaubte Rolle und das Team jedes Platzes.",
    en: "Everyone then sees the True Role, a differing Believed Role and the Team of every Seat.",
  },
  everythingRevealed: { de: "Alle sehen alle Rollen.", en: "Everyone sees all Roles." },
  newGame: { de: "Neues Spiel", en: "New game" },
  newGameQuestion: {
    de: "Alles außer den Plätzen und Namen wird gelöscht, auch die Vermutungen, Bluffs und Notizen der Mitspielenden. Danach wählst du Regelwerk und Rollenset neu.",
    en: "Everything but the Seats and names is cleared, also the Guesses, Bluffs and notes of the Players. Then you choose Rulebook and Role Set again.",
  },
  keepGame: { de: "Dieses Spiel behalten", en: "Keep this game" },
  startAnew: { de: "Löschen und neu beginnen", en: "Clear and start anew" },
} satisfies Texts;
