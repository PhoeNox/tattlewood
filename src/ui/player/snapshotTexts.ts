// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const snapshotTexts = {
  title: { de: "Momentaufnahme", en: "Snapshot" },
  received: {
    de: "Die Spielleitung hat dir eine Momentaufnahme des ganzen Tisches geschickt.",
    en: "The Moderator sent you a Snapshot of the whole table.",
  },
  open: { de: "Momentaufnahme ansehen", en: "View Snapshot" },
  close: { de: "Schließen", en: "Close" },
  madeAt: {
    de: (moment: string) => `Stand: ${moment}. Sie ändert sich nicht mehr.`,
    en: (moment: string) => `As of ${moment}. It does not change.`,
  },
  name: { de: "Name", en: "Name" },
  role: { de: "Rolle", en: "Role" },
  team: { de: "Team", en: "Team" },
  life: { de: "Leben", en: "Life" },
  markers: { de: "Marker", en: "Markers" },
  alive: { de: "lebt", en: "alive" },
} satisfies Texts;
