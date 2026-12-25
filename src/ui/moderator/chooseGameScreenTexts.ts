// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const chooseGameScreenTexts = {
  backToTable: { de: "Zurück zum Tisch", en: "Back to the table" },
  play: { de: "Mit diesem Spiel spielen", en: "Play this game" },
  copyAdvice: {
    de: "Das Spiel behält seine eigene Kopie beider Dateien. Spätere Importe ändern es nicht.",
    en: "The game keeps its own copy of both files. Later imports do not change it.",
  },
  clearsGame: {
    de: "Damit beginnt ein neues Spiel. Dabei wird alles außer den Plätzen und Namen gelöscht: Rollen, Teams, Marker, Tode, verbrauchte letzte Stimmen, Momentaufnahmen und der Verlauf, auch die Vermutungen, Bluffs und Notizen der Mitspielenden.",
    en: "This starts a new game, so everything but the Seats and names is cleared: Roles, Teams, Markers, deaths, spent last votes, Snapshots and the History, also the Guesses, Bluffs and notes of the Players.",
  },
} satisfies Texts;
