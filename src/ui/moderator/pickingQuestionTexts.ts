// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const pickingQuestionTexts = {
  whomNominates: {
    de: (nominator: string) => `Wen nominiert ${nominator}?`,
    en: (nominator: string) => `Whom does ${nominator} nominate?`,
  },
  clickSeat: { de: "Klicke einen Platz an.", en: "Click a Seat." },
} satisfies Texts;
