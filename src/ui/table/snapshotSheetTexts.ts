// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const snapshotSheetTexts = {
  title: { de: "Momentaufnahme", en: "Snapshot" },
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
