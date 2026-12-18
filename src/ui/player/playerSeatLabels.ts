// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import type { RevealedRole } from "../../table/endView";
import type { SeatId } from "../../table/game";
import type { PlayerView } from "../../table/playerView";
import type { PrivateNotes } from "../../table/privateNotes";
import { nameOf } from "../table/nameOf";
import type { SeatLabels } from "../table/seatLabels";
import { tableTexts } from "../table/tableTexts";
import { playerScreenTexts } from "./playerScreenTexts";
import { seatNotesTexts } from "./seatNotesTexts";

/** Once everything is revealed, every Seat shows its Roles and Team instead of "you" or a Guess. */
export function playerSeatLabels(
  view: PlayerView, notes: PrivateNotes, seat: SeatId, language: Language,
): SeatLabels {
  const revealed = view.revealedRoles?.find((other) => other.seat === seat);
  if (revealed !== undefined) return revealedLabels(view, revealed, language);
  if (seat === view.ownSeat) {
    const role = nameOf(view.roleSet?.roles, view.believedRole, language);
    return { role, notes: [playerScreenTexts.you[language]] };
  }
  return notedLabels(view, notes, seat, language);
}

/** The Team goes without "Team", because a longer line would wrap into the next Seat. */
function revealedLabels(
  { roleSet }: PlayerView, { trueRole, believedRole, team }: RevealedRole, language: Language,
): SeatLabels {
  const believedName = nameOf(roleSet?.roles, believedRole, language);
  const believed = believedName ? [tableTexts.believes[language](believedName)] : [];
  const teamName = nameOf(roleSet?.teams, team, language);
  const teams = teamName ? [teamName] : [];
  return { role: nameOf(roleSet?.roles, trueRole, language), notes: [...believed, ...teams] };
}

function notedLabels(
  { roleSet }: PlayerView, { guesses, notes }: PrivateNotes, seat: SeatId, language: Language,
): SeatLabels {
  const guess = nameOf(roleSet?.roles, guesses[seat], language);
  const role = guess && seatNotesTexts.guessOnSeat[language](guess);
  return { role, notes: seat in notes ? [seatNotesTexts.hasNote[language]] : [] };
}
