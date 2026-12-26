// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatSettings } from "../content/chatSettings";
import { endViewFor, type EndView } from "./endView";
import type { Game, Seat, SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import { canVote, todaysNominations } from "./nomination";
import { publicNomination, type PublicNomination } from "./nominationView";
import { handOversOf } from "./occupant";
import type { Phase } from "./phase";
import { roleViewFor, type RoleView } from "./roleView";
import type { Snapshot } from "./snapshot";
import { phaseThatCounts } from "./stage";
import { publicTimer, type Timer } from "./timer";
import { standing, type VoteStanding } from "./voteStanding";
import type { WishRecord } from "./wishToSpeak";

export interface PublicSeat {
  readonly id: SeatId;
  readonly playerName: string;
  /** A Pending Death is alive here. */
  readonly alive: boolean;
  /** Always true for the living; of the dead it tells who still has a vote. */
  readonly canVote: boolean;
  /** Tells a Player's browser that another person sits here, also after it was offline. */
  readonly handOvers: number;
}

/** Everything one Player may know, as the Moderator sends it. */
export interface PlayerView extends RoleView, EndView, WishRecord {
  /** A Player's browser forgets what it noted in a game with another number. */
  readonly gameNumber: number;
  readonly ownSeat: SeatId;
  readonly seats: readonly PublicSeat[];
  /** Tells a Player's browser which of two views is older. */
  readonly seatingNumber: number;
  /** Only the one that counts. */
  readonly phase?: Phase;
  /** Only ever the Player's own. */
  readonly snapshot?: Snapshot;
  readonly nomination?: PublicNomination;
  /** Of the closed votes of today. */
  readonly standing?: VoteStanding;
  readonly timer?: Timer;
  readonly chatSettings: ChatSettings;
}

/** Names each field a Player may see, so that a new secret field stays with the Moderator. */
export function viewFor(game: Game, seat: SeatId, now: number): PlayerView {
  const today = todaysNominations(game, now);
  return {
    gameNumber: game.gameNumber,
    ownSeat: seat,
    seats: game.seats.map((other) => publicSeat(game, other)),
    seatingNumber: game.seatingNumber,
    phase: phaseThatCounts(game),
    snapshot: game.seats.find((other) => other.id === seat)?.snapshot,
    nomination: publicNomination(game, now),
    standing: standing(today),
    wishesToSpeak: game.wishesToSpeak,
    timer: publicTimer(game),
    chatSettings: game.chatSettings,
    ...roleViewFor(game, seat),
    ...endViewFor(game),
  };
}

export function publicSeat(game: Game, seat: Seat): PublicSeat {
  return {
    id: seat.id,
    playerName: seat.playerName,
    alive: isAliveForPlayers(seat),
    canVote: canVote(game, seat),
    handOvers: handOversOf(seat),
  };
}
