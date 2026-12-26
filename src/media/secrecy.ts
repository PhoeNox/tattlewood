// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Where the receiver and the other person are: "outsideTalk" if only the other person is in the
 * Private Talk, "awayInTalk" if only the receiver is.
 */
export type Place = "sameTable" | "sameTalk" | "outsideTalk" | "awayInTalk";

/** Whoever would see and hear another person. */
export interface Receiver {
  readonly place: Place;
  readonly isModerator: boolean;
  /** At the table, for everyone alike. */
  readonly camerasHidden: boolean;
}

/** By day the table is still seen from a Private Talk, but no talk from outside. */
export function maySee({ place, camerasHidden }: Omit<Receiver, "isModerator">): boolean {
  return place === "sameTalk" || (place !== "outsideTalk" && !camerasHidden);
}

export function mayHear({ place }: Pick<Receiver, "place">): boolean {
  return place === "sameTable" || place === "sameTalk";
}

/** By night a microphone would tell Players whom the Moderator speaks with in private. */
export function mayKnowMicrophone({ place, isModerator, camerasHidden }: Receiver): boolean {
  return place === "sameTalk" || isModerator || !camerasHidden;
}
