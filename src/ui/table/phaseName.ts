// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import type { Phase } from "../../table/phase";
import { phaseTexts } from "./phaseTexts";

export function phaseName({ kind, number }: Phase, language: Language): string {
  return phaseTexts[kind][language](number);
}
