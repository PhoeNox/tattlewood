// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "./texts";

export const storageNoticeTexts = {
  blocked: {
    de: "Dein Browser speichert nichts für diese Seite. Sobald du sie schließt oder neu lädst, ist alles weg. Erlaube ihr in den Einstellungen des Browsers, Daten zu speichern.",
    en: "Your browser stores nothing for this page. Everything is gone once you close or reload it. Allow it to store data in the settings of your browser.",
  },
  full: {
    de: "Der Speicher deines Browsers für diese Seite ist voll. Neues ist weg, sobald du sie schließt oder neu lädst. Entferne importierte Dateien, die du nicht mehr brauchst.",
    en: "The storage of your browser for this page is full. Anything new is gone once you close or reload it. Remove imported files you no longer need.",
  },
} satisfies Texts;
