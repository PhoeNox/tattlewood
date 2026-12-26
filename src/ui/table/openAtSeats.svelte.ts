// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { untrack } from "svelte";
import type { Game, Seat, SeatId } from "../../table/game";
import { occupantKey, occupantsOf, type Occupants } from "../../table/occupant";
import type { PersonId } from "../../table/person";

type OccupiedSeat = Pick<Seat, "id" | "handOvers">;

/** What ends something open at a Seat, as the page is told it. */
interface TableInGame<TableSeat extends OccupiedSeat> extends Pick<Game, "gameNumber"> {
  readonly seats: readonly TableSeat[];
}

/**
 * What a page has open at which Seat: the menu of one person and one of its dialogs, whose names
 * are `Dialog`, with what is typed in each and not yet added. The dialog and the drafts end with
 * the game, and everything at a Seat ends once that is gone or has another Occupant. What has ended
 * stays so, also when the Moderator's browser returns with an earlier game.
 */
export class OpenAtSeats<Dialog extends string, TableSeat extends OccupiedSeat = OccupiedSeat> {
  readonly #table: () => TableInGame<TableSeat>;
  #menu = $state.raw<PersonId>();
  #dialog = $state.raw<{ readonly name: Dialog; readonly seat: SeatId }>();
  #drafts = $state.raw<Readonly<Record<SeatId, Partial<Record<Dialog, string>>>>>({});

  /** Called while a component is created. */
  constructor(table: () => TableInGame<TableSeat>) {
    this.#table = table;
    let seen = untrack(() => seenOf(table()));

    // ahead of what the component draws, so that nothing that has ended is drawn once more
    $effect.pre(() => {
      const before = seen;
      seen = seenOf(table());
      untrack(() => this.#endBetween(before, seen));
    });
  }

  /** Whose picture has its menu open. */
  get menu(): PersonId | undefined {
    return this.#menu;
  }

  toggleMenu(person: PersonId) {
    this.#menu = this.#menu === person ? undefined : person;
  }

  readonly closeMenu = () => {
    this.#menu = undefined;
  };

  /** The Seat this dialog is open for. */
  seatOf(name: Dialog): TableSeat | undefined {
    const dialog = this.#dialog;
    if (dialog?.name !== name) return undefined;
    return this.#table().seats.find(({ id }) => id === dialog.seat);
  }

  openDialog(name: Dialog, seat: SeatId) {
    this.#dialog = { name, seat };
  }

  /** What is typed in it stays for the next time. */
  readonly closeDialog = () => {
    this.#dialog = undefined;
  };

  /** What is typed in the open dialog and not yet added. */
  get draft(): string | undefined {
    return this.#dialog && this.#drafts[this.#dialog.seat]?.[this.#dialog.name];
  }

  set draft(typed: string | undefined) {
    if (this.#dialog === undefined) return;
    const { name, seat } = this.#dialog;
    const atSeat = { ...this.#drafts[seat], [name]: typed };
    this.#drafts = { ...this.#drafts, [seat]: atSeat };
  }

  #endBetween(before: Seen, now: Seen) {
    const isNewGame = before.gameNumber !== now.gameNumber;
    // the Moderator is never among the Occupants
    const isGone = (person: PersonId) =>
      occupantKey(before.occupants, person) !== occupantKey(now.occupants, person);

    if (this.#menu !== undefined && isGone(this.#menu)) this.closeMenu();
    if (this.#dialog && (isNewGame || isGone(this.#dialog.seat))) this.closeDialog();
    const drafts = Object.entries(this.#drafts).filter(([seat]) => !isNewGame && !isGone(seat));
    this.#drafts = Object.fromEntries(drafts);
  }
}

interface Seen {
  readonly gameNumber: number;
  readonly occupants: Occupants;
}

function seenOf({ gameNumber, seats }: TableInGame<OccupiedSeat>): Seen {
  const occupants = occupantsOf(seats);
  return { gameNumber, occupants };
}
