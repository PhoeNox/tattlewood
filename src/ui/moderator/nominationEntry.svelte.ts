// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Readable } from "../../session/readable";
import type { Game, SeatId } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";
import { phaseThatCounts } from "../../table/stage";

/** The Seats picked so far while the Moderator enters a nomination. */
export type Picking = { readonly nominator?: SeatId };

/** Never stops following the game, so the game must not outlive it. */
export class NominationEntry {
  #picking = $state<Picking>();
  #phaseKey: string | undefined;
  readonly #act: (action: ModeratorAction) => void;

  constructor(game: Readable<Game>, act: (action: ModeratorAction) => void) {
    this.#act = act;
    game.subscribe((next) => this.#follow(next));
  }

  /** None while no nomination is entered. */
  get picking(): Picking | undefined {
    return this.#picking;
  }

  start() {
    this.#picking = {};
  }

  cancel() {
    this.#picking = undefined;
  }

  /** The one who nominates first, then the one nominated, which enters the nomination. */
  pick(seat: SeatId) {
    if (this.#picking === undefined) return;
    const { nominator } = this.#picking;
    if (nominator === undefined) {
      this.#picking = { nominator: seat };
    } else {
      this.#act({ type: "nominate", nominator, nominee: seat });
      this.#picking = undefined;
    }
  }

  #follow(game: Game) {
    const phase = phaseThatCounts(game);
    const phaseKey = `${phase?.kind} ${phase?.number}`;
    const nominator = this.#picking?.nominator;
    if (phaseKey !== this.#phaseKey) {
      this.#phaseKey = phaseKey;
      this.#picking = undefined;
    } else if (nominator !== undefined && !game.seats.some((seat) => seat.id === nominator)) {
      this.#picking = {};
    }
  }
}
