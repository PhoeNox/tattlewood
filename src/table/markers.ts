// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Text } from "../content/text";
import type { Game, SeatId } from "./game";

/** A reminder of what is in effect on a Seat, from a Role or in the Moderator's own words. */
export type Marker = Text;

/** Only the Moderator sees them. */
export interface SeatMarkers {
  /** Missing on a Seat that never had one. */
  readonly markers?: readonly Marker[];
}

export type PlaceMarker = { type: "placeMarker"; seat: SeatId; marker: Marker };

export type RemoveMarker = { type: "removeMarker"; seat: SeatId; index: number };

/** For a Seat whose Roles change wholesale, since its Markers belonged to the earlier ones. */
export const noMarkers = { markers: undefined } satisfies SeatMarkers;

export function markersOf(seat: SeatMarkers): readonly Marker[] {
  return seat.markers ?? [];
}

export function placeMarker(game: Game, { seat, marker }: PlaceMarker): Game {
  const seats = game.seats.map((other) =>
    other.id === seat ? { ...other, markers: [...markersOf(other), marker] } : other,
  );
  return { ...game, seats };
}

export function removeMarker(game: Game, { seat, index }: RemoveMarker): Game {
  const seats = game.seats.map((other) =>
    other.id === seat
      ? { ...other, markers: markersOf(other).filter((_, position) => position !== index) }
      : other,
  );
  return { ...game, seats };
}

/** The Markers of the True Roles on the Seats, each once. */
export function offeredMarkers({ roleSet, seats }: Game): readonly Marker[] {
  const inPlay = new Set(seats.map((seat) => seat.trueRole));
  const roles = roleSet?.roles.filter((role) => inPlay.has(role.id)) ?? [];
  const markers = roles.flatMap((role) => role.markers);
  const byText = new Map(markers.map((marker) => [JSON.stringify(marker), marker]));
  return [...byText.values()];
}
