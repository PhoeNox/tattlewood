// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Readable } from "../../session/readable";
import type { Game, Seat, SeatId } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";
import { isStillSeated, occupantsOf, type Occupant } from "../../table/occupant";
import { phaseThatCounts } from "../../table/stage";

/**
 * Whom the Moderator is entering a nomination for, until the nominee is picked. Never stops
 * following the game, so the game must not outlive it.
 */
export class NominationEntry {
  #nominator = $state.raw<Occupant>();
  #phaseKey: string | undefined;
  readonly #act: (action: ModeratorAction) => void;

  constructor(game: Readable<Game>, act: (action: ModeratorAction) => void) {
    this.#act = act;
    game.subscribe((next) => this.#follow(next));
  }

  /** None while no nomination is entered. */
  get nominator(): SeatId | undefined {
    return this.#nominator?.seat;
  }

  start({ id, handOvers }: Pick<Seat, "id" | "handOvers">) {
    this.#nominator = { seat: id, handOvers };
  }

  readonly cancel = () => {
    this.#nominator = undefined;
  };

  pick(nominee: SeatId) {
    if (this.nominator === undefined) return;
    this.#act({ type: "nominate", nominator: this.nominator, nominee });
    this.cancel();
  }

  /** What was begun for one Occupant and Phase does not go on for another one. */
  #follow(game: Game) {
    const phase = phaseThatCounts(game);
    const phaseKey = `${phase?.kind} ${phase?.number}`;
    const occupants = occupantsOf(game.seats);
    const isGone = this.#nominator !== undefined && !isStillSeated(occupants, this.#nominator);
    if (phaseKey !== this.#phaseKey || isGone) this.cancel();
    this.#phaseKey = phaseKey;
  }
}
