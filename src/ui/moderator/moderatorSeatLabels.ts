// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { textIn } from "../../content/text";
import type { Language } from "../../language";
import type { Game, Seat } from "../../table/game";
import { differingBeliefs } from "../../table/identity";
import { markersOf } from "../../table/markers";
import { nameOf } from "../table/nameOf";
import type { SeatLabels, ShownTag } from "../table/seatLabels";
import { shownTeam } from "../table/shownTeam";
import { tableTexts } from "../table/tableTexts";
import { toldRole } from "../table/toldRole";
import { moderatorSeatLabelsTexts } from "./moderatorSeatLabelsTexts";

export function moderatorSeatLabels(
  { rulebook, roleSet }: Pick<Game, "rulebook" | "roleSet">, seat: Seat, connected: boolean,
  language: Language,
): SeatLabels {
  const { believedRole } = differingBeliefs(seat);
  const believedName = nameOf(roleSet?.roles, believedRole, language) ?? "";
  const believed = believedRole === undefined ? [] : [tableTexts.believes[language](believedName)];
  const offline = connected ? [] : [moderatorSeatLabelsTexts.offline[language]];
  const trueRole = roleSet?.roles.find(({ id }) => id === seat.trueRole);
  return {
    role: trueRole && textIn(trueRole.name, language),
    team: shownTeam(rulebook?.teams ?? [], seat.team, language),
    told: trueRole && rulebook ? [toldRole(trueRole, seat.team, rulebook, language)] : [],
    notes: [...believed, ...offline],
    tags: markerTags(seat, language),
  };
}

/** While the disc shows the vote, the name of the Role stands at that of the Player. */
export function duringVote(labels: SeatLabels): SeatLabels {
  const { role, notes } = labels;
  return role === undefined ? labels : { ...labels, notes: [role, ...notes] };
}

export function markerTags(seat: Seat, language: Language): ShownTag[] {
  return markersOf(seat).map(({ id, text }) => ({ id, text: textIn(text, language) }));
}
