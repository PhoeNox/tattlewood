// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import { playerNameAt } from "../../table/game";
import { theModerator, type PersonId } from "../../table/person";
import type { PublicSeat } from "../../table/playerView";
import { tableTexts } from "../table/tableTexts";

/** What it takes of a Seat to name its Player. */
export type NamedSeat = Pick<PublicSeat, "id" | "playerName">;

/** Empty for a Seat that is gone. */
export function personName(
  seats: readonly NamedSeat[], person: PersonId, language: Language,
): string {
  if (person === theModerator) return tableTexts.moderator[language];
  return playerNameAt(seats, person) ?? "";
}
