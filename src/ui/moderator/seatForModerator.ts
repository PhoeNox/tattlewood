// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { textIn } from "../../content/text";
import type { Language } from "../../language";
import type { Game, Seat, SeatId } from "../../table/game";
import { differingBeliefs } from "../../table/identity";
import { lifeOf } from "../../table/life";
import { markersOf } from "../../table/markers";
import { canVote, currentNomination } from "../../table/nomination";
import { publicNomination } from "../../table/nominationView";
import { hasRaisedHand, shownVote } from "../../table/shownVote";
import { nameOf } from "../table/nameOf";
import { nominationPart } from "../table/nominationPart";
import type { SeatLabels, ShownSeat, ShownTag } from "../table/shownSeat";
import { shownTeam } from "../table/shownTeam";
import { tableTexts } from "../table/tableTexts";
import { toldRole } from "../table/toldRole";
import { seatForModeratorTexts } from "./seatForModeratorTexts";
import { seatMarkersTexts } from "./seatMarkersTexts";

/** What this Seat shows at the Moderator's table, by the steady clock. */
export function seatForModerator(
  game: Game, seat: Seat, now: number, connected: boolean, language: Language,
): ShownSeat {
  const nomination = publicNomination(game, now);
  const table = { winner: game.winner, nomination };
  const hands = currentNomination(game, now)?.hands ?? [];
  const weightOf = (voter: SeatId) => hands.find((hand) => hand.seat === voter)?.weight ?? 1;
  const vote = nomination && shownVote(nomination, seat.id, weightOf);
  const labels = labelsOf(game, seat, connected, language);
  return {
    ...vote === undefined ? labels : duringVote(labels),
    playerName: seat.playerName,
    life: lifeOf(seat),
    canVote: canVote(game, seat),
    part: nomination && nominationPart(nomination, seat.id),
    hand: hasRaisedHand(table, seat.id),
    vote,
    absent: !connected,
    tags: markerTags(seat, language),
    addTagName: seatMarkersTexts.add[language](seat.playerName),
  };
}

function labelsOf(
  { rulebook, roleSet }: Game, seat: Seat, connected: boolean, language: Language,
): SeatLabels {
  const { believedRole } = differingBeliefs(seat);
  const believedName = nameOf(roleSet?.roles, believedRole, language) ?? "";
  const believed = believedRole === undefined ? [] : [tableTexts.believes[language](believedName)];
  const offline = connected ? [] : [seatForModeratorTexts.offline[language]];
  const trueRole = roleSet?.roles.find(({ id }) => id === seat.trueRole);
  return {
    role: trueRole && textIn(trueRole.name, language),
    team: shownTeam(rulebook?.teams ?? [], seat.team, language),
    told: trueRole && rulebook ? [toldRole(trueRole, seat.team, rulebook, language)] : [],
    notes: [...believed, ...offline],
  };
}

/** While the disc shows the vote, the name of the Role stands at that of the Player. */
function duringVote(labels: SeatLabels): SeatLabels {
  const { role, notes } = labels;
  return role === undefined ? labels : { ...labels, notes: [role, ...notes] };
}

export function markerTags(seat: Seat, language: Language): ShownTag[] {
  return markersOf(seat).map((marker) => {
    const text = textIn(marker.text, language);
    return { id: marker.id, text, removeName: seatMarkersTexts.remove[language](text) };
  });
}
