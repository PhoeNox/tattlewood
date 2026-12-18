// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const pickingQuestionTexts = {
  whoNominates: { de: "Wer nominiert?", en: "Who nominates?" },
  whomNominates: {
    de: (nominator: string) => `Wen nominiert ${nominator}?`,
    en: (nominator: string) => `Whom does ${nominator} nominate?`,
  },
} satisfies Texts;
