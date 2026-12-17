// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const leaveRoomTexts = {
  leave: { de: "Raum verlassen", en: "Leave the Room" },
  question: {
    de: "Der Raum wird für immer geschlossen: Das Spiel, die Plätze und die Einladung sind weg, und die Mitspielenden erfahren es. Für ein weiteres Spiel öffnest du einen neuen Raum mit einer neuen Einladung.",
    en: "The Room is closed for good: the game, the Seats and the Invitation are gone, and the Players are told. For another game you open a new Room with a new Invitation.",
  },
  stay: { de: "Im Raum bleiben", en: "Stay in the Room" },
  leaveForGood: { de: "Endgültig verlassen", en: "Leave for good" },
} satisfies Texts;
