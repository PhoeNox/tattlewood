// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const fileChoiceTexts = {
  none: { de: "Noch nichts vorhanden.", en: "Nothing here yet." },
  importFile: { de: "Datei importieren", en: "Import a file" },
  remove: { de: "Entfernen", en: "Remove" },
  removeNamed: {
    de: (name: string) => `${name} entfernen`,
    en: (name: string) => `Remove ${name}`,
  },
  imported: {
    de: (name: string) => `${name} ist importiert.`,
    en: (name: string) => `${name} has been imported.`,
  },
  replaced: {
    de: (name: string) => `${name} ist importiert und ersetzt die frühere Datei mit derselben id.`,
    en: (name: string) =>
      `${name} has been imported and replaces the earlier file with the same id.`,
  },
  removed: {
    de: (name: string) => `${name} ist entfernt.`,
    en: (name: string) => `${name} has been removed.`,
  },
  rejected: {
    de: (file: string) => `${file} wurde nicht importiert. Fehler in der Datei:`,
    en: (file: string) => `${file} has not been imported. Errors in the file:`,
  },
  line: {
    de: (line: number) => `Zeile ${line}:`,
    en: (line: number) => `Line ${line}:`,
  },
} satisfies Texts;
