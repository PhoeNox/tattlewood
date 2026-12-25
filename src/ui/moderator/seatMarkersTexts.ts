// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatMarkersTexts = {
  add: {
    de: (name: string) => `Marker für ${name} hinzufügen`,
    en: (name: string) => `Add a Marker to ${name}`,
  },
  title: {
    de: (name: string) => `Marker für ${name}`,
    en: (name: string) => `Markers for ${name}`,
  },
  remove: {
    de: (marker: string) => `Marker ${marker} entfernen`,
    en: (marker: string) => `Remove Marker ${marker}`,
  },
  offered: { de: "Marker der Rollen im Spiel", en: "Markers of the Roles in play" },
  further: { de: "Weitere Marker", en: "Other Markers" },
  own: { de: "Eigener Marker", en: "Own Marker" },
  secret: {
    de: "Marker sieht nur die Spielleitung.",
    en: "Only the Moderator sees Markers.",
  },
} satisfies Texts;
