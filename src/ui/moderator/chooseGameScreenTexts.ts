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
  clearsRoles: {
    de: "Die schon ausgeteilten Rollen werden dabei gelöscht.",
    en: "This clears the Roles already dealt.",
  },
} satisfies Texts;
