// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Text } from "../content/text";
import { changeSeat, type Game, type SeatId } from "./game";

/** A reminder of what is in effect on a Seat, from a Role or in the Moderator's own words. */
export type Marker = Text;

/** Unique among the Markers on one Seat. */
export type MarkerId = number;

/** Two of the same text stay apart, so that removing one never takes the other. */
export interface PlacedMarker {
  readonly id: MarkerId;
  readonly text: Marker;
}

/** Only the Moderator sees them. */
export interface SeatMarkers {
  /** Missing on a Seat that never had one. */
  readonly markers?: readonly PlacedMarker[];
}

export type PlaceMarker = { type: "placeMarker"; seat: SeatId; marker: Marker };

/** Removing a Marker that is gone already changes nothing. */
export type RemoveMarker = { type: "removeMarker"; seat: SeatId; marker: MarkerId };

export function markersOf(seat: SeatMarkers): readonly PlacedMarker[] {
  return seat.markers ?? [];
}

export function placeMarker(game: Game, { seat, marker }: PlaceMarker): Game {
  return changeSeat(game, seat, (other) => {
    const markers = withMarker(markersOf(other), marker);
    return { ...other, markers };
  });
}

function withMarker(placed: readonly PlacedMarker[], text: Marker): PlacedMarker[] {
  const id = Math.max(0, ...placed.map((marker) => marker.id)) + 1;
  return [...placed, { id, text }];
}

export function removeMarker(game: Game, { seat, marker }: RemoveMarker): Game {
  return changeSeat(game, seat, (other) => {
    const markers = markersOf(other).filter(({ id }) => id !== marker);
    return { ...other, markers };
  });
}

/** The Markers of the True Roles on the Seats, each once. */
export function offeredMarkers({ roleSet, seats }: Game): readonly Marker[] {
  const inPlay = new Set(seats.map((seat) => seat.trueRole));
  const roles = roleSet?.roles.filter((role) => inPlay.has(role.id)) ?? [];
  return eachOnce(roles.flatMap((role) => role.markers));
}

/** The other Markers of the Role Set, each once. */
export function furtherMarkers(game: Game): readonly Marker[] {
  const offered = new Set(offeredMarkers(game).map(keyOf));
  const all = eachOnce(game.roleSet?.roles.flatMap((role) => role.markers) ?? []);
  return all.filter((marker) => !offered.has(keyOf(marker)));
}

/** The same for two Markers of the same text. */
export function keyOf(marker: Marker): string {
  return JSON.stringify(marker);
}

function eachOnce(markers: readonly Marker[]): Marker[] {
  const byText = new Map(markers.map((marker) => [keyOf(marker), marker]));
  return [...byText.values()];
}
