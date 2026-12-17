// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatSnapshotTexts = {
  title: { de: "Momentaufnahme", en: "Snapshot" },
  advice: {
    de: "Zeigt dieser Person alle Rollen, Teams, Marker und Tode, wie du sie jetzt siehst. Sie ändert sich danach nicht mehr.",
    en: "Shows this person every Role, Team, Marker and death as you see them now. It does not change afterwards.",
  },
  held: {
    de: (moment: string) => `Hat eine Momentaufnahme von ${moment}.`,
    en: (moment: string) => `Holds a Snapshot from ${moment}.`,
  },
  send: { de: "Momentaufnahme senden", en: "Send Snapshot" },
  sendNew: { de: "Neue Momentaufnahme senden", en: "Send a new Snapshot" },
  question: {
    de: (playerName: string) => `Wirklich an ${playerName} senden?`,
    en: (playerName: string) => `Really send it to ${playerName}?`,
  },
  confirm: {
    de: (playerName: string) => `An ${playerName} senden`,
    en: (playerName: string) => `Send to ${playerName}`,
  },
  cancel: { de: "Abbrechen", en: "Cancel" },
} satisfies Texts;
