// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { endViewFor, type EndView } from "./endView";
import type { Game, Seat, SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import { canVote, ownHand, type OwnHand } from "./nomination";
import { publicNomination, type PublicNomination } from "./nominationView";
import type { Phase } from "./phase";
import { roleViewFor, type RoleView } from "./roleView";
import type { Snapshot } from "./snapshot";
import { phaseThatCounts } from "./stage";
import { viewAt } from "./viewAt";

export interface PublicSeat {
  readonly id: SeatId;
  readonly playerName: string;
  /** A Pending Death is alive here. */
  readonly alive: boolean;
  /** Always true for the living; of the dead it tells who still has a vote. */
  readonly canVote: boolean;
}

/** Everything one Player may know. */
export interface PlayerView extends RoleView, EndView {
  /** A Player's browser forgets what it noted in a game with another number. */
  readonly gameNumber: number;
  readonly ownSeat: SeatId;
  readonly seats: readonly PublicSeat[];
  /** Only the one that counts. */
  readonly phase?: Phase;
  /** Only ever the Player's own. */
  readonly snapshot?: Snapshot;
  readonly nomination?: PublicNomination;
  /** Only while a nomination is open. */
  readonly ownHand?: OwnHand;
}

/** Names each field a Player may see, so that a new secret field stays with the Moderator. */
export function viewFor(game: Game, seat: SeatId, now: number): PlayerView {
  const view: PlayerView = {
    gameNumber: game.gameNumber,
    ownSeat: seat,
    seats: game.seats.map((other) => publicSeat(game, other)),
    phase: phaseThatCounts(game),
    snapshot: game.seats.find((other) => other.id === seat)?.snapshot,
    nomination: publicNomination(game, now),
    ownHand: ownHand(game, seat),
    ...roleViewFor(game, seat),
    ...endViewFor(game),
  };
  return viewAt(view, now);
}

function publicSeat(game: Game, seat: Seat): PublicSeat {
  return {
    id: seat.id,
    playerName: seat.playerName,
    alive: isAliveForPlayers(seat),
    canVote: canVote(game, seat),
  };
}
