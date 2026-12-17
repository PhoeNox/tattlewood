// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const seatPanelTexts = {
  chooseSeat: {
    de: "Klicke einen Platz an, um ihn zu verschieben oder zu löschen.",
    en: "Click a Seat to move or delete it.",
  },
  connected: { de: "verbunden", en: "connected" },
  notConnected: { de: "nicht verbunden", en: "not connected" },
  moveCounterclockwise: { de: "Gegen den Uhrzeigersinn rücken", en: "Move counterclockwise" },
  moveClockwise: { de: "Im Uhrzeigersinn rücken", en: "Move clockwise" },
  deleteSeat: { de: "Platz löschen", en: "Delete Seat" },
  deleteAdvice: {
    de: "Wer hier sitzt, bekommt nichts mehr vom Tisch und erfährt es sofort oder bei der Rückkehr.",
    en: "Whoever sits here receives nothing more from the table and is told so now or on return.",
  },
} satisfies Texts;
