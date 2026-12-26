// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { areHandsVotesIn } from "./nomination";
import type { PersonId } from "./person";

export interface WishRecord {
  /** Whose Hand is raised, in the order in which they went up. No vote is among them. */
  readonly wishesToSpeak: readonly PersonId[];
}

/** Raises or lowers the own Hand; the vote that a hand is during a Vote is a `RaiseHand`. */
export type WishToSpeak = { type: "wishToSpeak"; raised: boolean };

/** The same game while hands are votes, or when the Hand is that way already. */
export function wishToSpeak(game: Game, person: PersonId, { raised }: WishToSpeak): Game {
  if (areHandsVotesIn(game) || game.wishesToSpeak.includes(person) === raised) return game;
  const wishesToSpeak = wishesAfter(game.wishesToSpeak, person, raised);
  return { ...game, wishesToSpeak };
}

/** Whoever raises their Hand comes last. */
export function wishesAfter(
  wishes: readonly PersonId[], person: PersonId, raised: boolean,
): readonly PersonId[] {
  const others = wishes.filter((other) => other !== person);
  return raised ? [...others, person] : others;
}

/** The same game when none of their Hands is raised. */
export function withoutWishesOf(game: Game, ...people: PersonId[]): Game {
  const wishesToSpeak = game.wishesToSpeak.filter((person) => !people.includes(person));
  return wishesToSpeak.length === game.wishesToSpeak.length ? game : { ...game, wishesToSpeak };
}
