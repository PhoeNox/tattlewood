// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatMarkersTexts = {
  title: { de: "Marker", en: "Markers" },
  none: { de: "Auf diesem Platz liegt kein Marker.", en: "There is no Marker on this Seat." },
  remove: {
    de: (marker: string) => `Marker ${marker} entfernen`,
    en: (marker: string) => `Remove Marker ${marker}`,
  },
  offered: { de: "Marker der Rollen im Spiel", en: "Markers of the Roles in play" },
  own: { de: "Eigener Marker", en: "Own Marker" },
  place: { de: "Setzen", en: "Place" },
  secret: {
    de: "Marker sieht nur die Spielleitung.",
    en: "Only the Moderator sees Markers.",
  },
} satisfies Texts;
