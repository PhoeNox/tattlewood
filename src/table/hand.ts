// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { areHandsVotesIn } from "./nomination";
import type { PersonId } from "./person";

export interface HandRecord {
  /** Whose Hand is raised, in the order in which they went up. No vote is among them. */
  readonly raisedHands: readonly PersonId[];
}

/** Raises or lowers the own Hand; the vote that a hand is during a Vote is a `CastVote`. */
export type MoveHand = { type: "moveHand"; raised: boolean };

/** The same game while hands are votes, or when the Hand is that way already. */
export function moveHand(game: Game, person: PersonId, { raised }: MoveHand): Game {
  if (areHandsVotesIn(game) || game.raisedHands.includes(person) === raised) return game;
  const raisedHands = handsAfter(game.raisedHands, person, raised);
  return { ...game, raisedHands };
}

/** Whoever raises their Hand comes last. */
export function handsAfter(
  hands: readonly PersonId[], person: PersonId, raised: boolean,
): readonly PersonId[] {
  const others = hands.filter((other) => other !== person);
  return raised ? [...others, person] : others;
}

/** The same game when none of their Hands is raised. */
export function withoutHandsOf(game: Game, ...people: PersonId[]): Game {
  const raisedHands = game.raisedHands.filter((person) => !people.includes(person));
  return raisedHands.length === game.raisedHands.length ? game : { ...game, raisedHands };
}
