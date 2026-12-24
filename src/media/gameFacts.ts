// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "../table/game";
import { areCamerasHidden } from "../table/phase";
import { phaseThatCounts } from "../table/stage";

/** All that the mesh knows of the game. */
export interface GameFacts {
  readonly camerasHidden: boolean;
  /** Whoever sits there; the size of the pictures follows it. */
  readonly seatCount: number;
  /** The Seat this page sits at; the Moderator has none. */
  readonly ownSeat?: SeatId;
}

/** What a page goes by until it is told of the game. */
export const noGameFacts: GameFacts = { camerasHidden: false, seatCount: 0 };

/** What the game of the Moderator and the view of a Player have in common. */
interface KnownGame extends Pick<Game, "phase" | "rolesShown" | "winner"> {
  readonly seats: readonly unknown[];
  readonly ownSeat?: SeatId;
}

export function gameFacts(game: KnownGame): GameFacts {
  const phase = phaseThatCounts(game);
  return {
    camerasHidden: areCamerasHidden({ phase, winner: game.winner }),
    seatCount: game.seats.length,
    ownSeat: game.ownSeat,
  };
}
