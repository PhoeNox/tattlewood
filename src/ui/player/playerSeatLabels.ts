// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../../content/roles";
import type { TeamId } from "../../content/rulebook";
import type { Language } from "../../language";
import type { RevealedRole } from "../../table/endView";
import type { SeatId } from "../../table/game";
import type { PlayerView } from "../../table/playerView";
import { bluffOf, type PrivateNotes } from "../../table/privateNotes";
import { nameOf } from "../table/nameOf";
import { roleTexts } from "../table/roleTexts";
import type { SeatLabels } from "../table/seatLabels";
import { shownTeam } from "../table/shownTeam";
import { tableTexts } from "../table/tableTexts";
import { toldByItself, toldRole, type ToldRole } from "../table/toldRole";
import { notedRoleTexts } from "./notedRoleTexts";
import { playerScreenTexts } from "./playerScreenTexts";

export function playerSeatLabels(
  view: PlayerView, notes: PrivateNotes, seat: SeatId, language: Language,
): SeatLabels {
  const labels = discLabels(view, notes, seat, language);
  return { ...labels, tags: notes.notes[seat] };
}

/** Once everything is revealed, every disc shows its Role and Team and nothing that was noted. */
function discLabels(
  view: PlayerView, notes: PrivateNotes, seat: SeatId, language: Language,
): SeatLabels {
  const revealed = view.revealedRoles?.find((other) => other.seat === seat);
  if (revealed !== undefined) return revealedLabels(view, revealed, language);
  if (seat === view.ownSeat) return ownLabels(view, notes, language);
  return guessedLabels(view, notes, seat, language);
}

function ownLabels(view: PlayerView, noted: PrivateNotes, language: Language): SeatLabels {
  const { roleSet, rolesShown, ownSeat, believedRole, believedTeam } = view;
  const bluff = bluffOf(noted, ownSeat, believedRole);
  const notes = [playerScreenTexts.you[language]];
  const known = nameOf(roleSet?.roles, believedRole, language);
  const role = rolesShown ? known ?? roleTexts.noRole[language] : undefined;
  const team = shownTeam(roleSet?.teams ?? [], believedTeam, language);
  const held = toldOf(view, believedRole, believedTeam, language);
  const bluffed = roleSet?.roles.find(({ id }) => id === bluff);
  if (roleSet === undefined || bluffed === undefined) return { role, team, told: held, notes };
  // without a Role there is nothing to tell but that and the Team, which the disc now leaves out
  const real = held.length === 0 && role !== undefined ? [{ name: role, team }] : held;
  const own = real.map((told) => ({ ...told, remark: roleTexts.yourRole[language] }));
  const pretended = toldByItself(bluffed, roleSet, language);
  const remark = notedRoleTexts.yourBluff[language];
  return {
    role: pretended.name,
    team: pretended.team,
    isNoted: true,
    caption: notedRoleTexts.bluffOnDisc[language],
    told: [...own, { ...pretended, remark }],
    // first, so that a narrow name plate cuts off "you" and not the Role
    notes: role === undefined ? notes : [role, ...notes],
  };
}

/** The note of the Team goes without "Team", because a longer line would wrap into the next Seat. */
function revealedLabels(
  view: PlayerView, { seat, trueRole, believedRole, team }: RevealedRole, language: Language,
): SeatLabels {
  const { roleSet } = view;
  const believedName = nameOf(roleSet?.roles, believedRole, language);
  const believed = believedName ? [tableTexts.believes[language](believedName)] : [];
  const shown = shownTeam(roleSet?.teams ?? [], team, language);
  const teams = shown ? [shown.name] : [];
  const role = nameOf(roleSet?.roles, trueRole, language);
  const told = toldOf(view, trueRole, team, language);
  const own = seat === view.ownSeat ? [playerScreenTexts.you[language]] : [];
  return { role, team: shown, told, notes: [...believed, ...teams, ...own] };
}

function guessedLabels(
  { roleSet }: PlayerView, { guesses }: PrivateNotes, seat: SeatId, language: Language,
): SeatLabels {
  const guess = roleSet?.roles.find(({ id }) => id === guesses[seat]);
  if (roleSet === undefined || guess === undefined) return { told: [], notes: [] };
  const told = toldByItself(guess, roleSet, language);
  const role = notedRoleTexts.guessOnDisc[language](told.name);
  const remark = notedRoleTexts.yourGuess[language];
  return { role, team: told.team, isNoted: true, told: [{ ...told, remark }], notes: [] };
}

function toldOf(
  { roleSet }: PlayerView, role: RoleId | undefined, team: TeamId | undefined, language: Language,
): ToldRole[] {
  const known = roleSet?.roles.find(({ id }) => id === role);
  return roleSet && known ? [toldRole(known, team, roleSet, language)] : [];
}
