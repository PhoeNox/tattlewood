// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Texts } from "../texts";

export const phaseTexts = {
  day: { de: (number: number) => `Tag ${number}`, en: (number: number) => `Day ${number}` },
  night: { de: (number: number) => `Nacht ${number}`, en: (number: number) => `Night ${number}` },
} satisfies Texts;
