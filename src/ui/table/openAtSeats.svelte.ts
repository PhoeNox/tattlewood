// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, Seat, SeatId } from "../../table/game";
import { occupantKey, occupantsOf } from "../../table/occupant";
import type { PersonId } from "../../table/person";
import type { RunningTalk } from "../../talk/talks";
import { onNewcomerTo } from "../talk/onNewcomer.svelte";

/** What ends something open at a Seat, as the page is told it. */
interface TablePage extends Pick<Game, "gameNumber"> {
  readonly seats: readonly Pick<Seat, "id" | "handOvers">[];
  readonly ownTalk?: RunningTalk;
}

/**
 * What a page has open at which Seat: the menu of one person and one of its dialogs, whose names
 * are `Dialog`, with what is typed in each and not yet added. Both close when someone new can hear
 * this person. The dialog and the drafts also end with the game, and everything at a Seat ends once
 * that is gone or has another Occupant. Created while a component is, whose end it shares.
 */
export class OpenAtSeats<Dialog extends string> {
  /** Each key names what it was opened for, so that it matches nothing that comes after that. */
  #menu = $state.raw<{ readonly person: PersonId; readonly key: string }>();
  #dialog = $state.raw<{
    readonly name: Dialog; readonly seat: SeatId; readonly key: string;
  }>();
  readonly #drafts = $state<Record<string, string | undefined>>({});
  readonly #page: () => TablePage;
  readonly #gameNumber = $derived.by(() => this.#page().gameNumber);
  /** The Moderator is not among them. */
  readonly #occupants = $derived.by(() => occupantsOf(this.#page().seats));

  constructor(page: () => TablePage) {
    this.#page = page;
    onNewcomerTo(() => page().ownTalk, () => {
      this.closeMenu();
      this.closeDialog();
    });
  }

  /** Whose picture has its menu open. */
  get menu(): PersonId | undefined {
    const menu = this.#menu;
    if (menu === undefined) return undefined;
    return menu.key === this.#menuKey(menu.person) ? menu.person : undefined;
  }

  toggleMenu(person: PersonId) {
    if (this.menu === person) this.closeMenu();
    else this.#menu = { person, key: this.#menuKey(person) };
  }

  readonly closeMenu = () => {
    this.#menu = undefined;
  };

  /** Which Seat this dialog is open for. */
  seatOf(name: Dialog): SeatId | undefined {
    const dialog = this.#dialog;
    if (dialog?.name !== name) return undefined;
    return dialog.key === this.#dialogKey(name, dialog.seat) ? dialog.seat : undefined;
  }

  openDialog(name: Dialog, seat: SeatId) {
    this.#dialog = { name, seat, key: this.#dialogKey(name, seat) };
  }

  /** What is typed in it stays for the next time. */
  readonly closeDialog = () => {
    this.#dialog = undefined;
  };

  /** What is typed in the open dialog and not yet added. */
  get draft(): string | undefined {
    return this.#dialog && this.#drafts[this.#dialog.key];
  }

  set draft(typed: string | undefined) {
    if (this.#dialog) this.#drafts[this.#dialog.key] = typed;
  }

  #menuKey(person: PersonId): string {
    return occupantKey(this.#occupants, person);
  }

  #dialogKey(name: Dialog, seat: SeatId): string {
    return `${this.#gameNumber} ${name} ${occupantKey(this.#occupants, seat)}`;
  }
}
