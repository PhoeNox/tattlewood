// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { gameFacts } from "../media/gameFacts";
import type { Game } from "../table/game";
import type { Phase } from "../table/phase";
import { phaseThatCounts } from "../table/stage";

/** Whether this change of the game brings everyone back to the table. */
export function endsTalks(before: Game, after: Game): boolean {
  const phase = phaseThatCounts(after);
  const beginsPhase = phase !== undefined && !isSamePhase(phase, phaseThatCounts(before));
  const changesCameras = gameFacts(before).camerasHidden !== gameFacts(after).camerasHidden;
  return beginsPhase || changesCameras;
}

function isSamePhase(phase: Phase, other: Phase | undefined): boolean {
  return phase.kind === other?.kind && phase.number === other.number;
}
