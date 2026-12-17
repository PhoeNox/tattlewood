// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const roomInOtherTabTexts = {
  heading: {
    de: "Dieser Raum ist schon in einem anderen Tab offen",
    en: "This Room is already open in another tab",
  },
  advice: {
    de: "Spiele in dem anderen Tab weiter. Sobald du ihn schließt, übernimmt dieser Tab den Raum.",
    en: "Carry on in the other tab. As soon as you close it, this tab takes the Room over.",
  },
} satisfies Texts;
