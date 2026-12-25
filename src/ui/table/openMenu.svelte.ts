// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Seat } from "../../table/game";
import { occupantsOf, type Occupants } from "../../table/occupant";
import type { PersonId } from "../../table/person";

/**
 * Whose picture has its menu open, never more than one. What was opened for one Occupant closes by
 * itself once the Seat is gone or has another one.
 */
export class OpenMenu {
  #opened = $state.raw<{ readonly person: PersonId; readonly handOvers?: number }>();
  readonly #seats: () => readonly Pick<Seat, "id" | "handOvers">[];
  /** The Moderator is not among them. */
  readonly #occupants: Partial<Occupants> = $derived.by(() => occupantsOf(this.#seats()));

  constructor(seats: () => readonly Pick<Seat, "id" | "handOvers">[]) {
    this.#seats = seats;
  }

  get person(): PersonId | undefined {
    if (this.#opened === undefined) return undefined;
    const { person, handOvers } = this.#opened;
    return this.#occupants[person] === handOvers ? person : undefined;
  }

  toggle(person: PersonId) {
    if (this.person === person) this.close();
    else this.#opened = { person, handOvers: this.#occupants[person] };
  }

  readonly close = () => {
    this.#opened = undefined;
  };
}
