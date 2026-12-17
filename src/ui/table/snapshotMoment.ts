// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import type { Snapshot } from "../../table/snapshot";
import { phaseName } from "./phaseName";

/** When a Snapshot was made, by phase and clock, such as "Night 2, 21:14". */
export function snapshotMoment({ madeAt, phase }: Snapshot, language: Language): string {
  const madeAtDate = new Date(madeAt);
  const time = madeAtDate.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
  return phase ? `${phaseName(phase, language)}, ${time}` : time;
}
