// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Text } from "../content/text";
import type { Game, Seat, SeatId } from "./game";
import { recorded } from "./history";
import { lifeOf, type Life } from "./life";
import { markersOf, type Marker } from "./markers";
import type { Phase } from "./phase";

/**
 * A Seat as the Moderator saw it. Roles and Teams are kept by name, so that the copy reads the same
 * whatever happens to the game later. A believed value is there only where it differs.
 */
export interface SnapshotSeat {
  readonly playerName: string;
  readonly trueRole?: Text;
  readonly believedRole?: Text;
  readonly team?: Text;
  readonly believedTeam?: Text;
  readonly life: Life;
  readonly markers: readonly Marker[];
}

/** A one-time copy of the whole table, the one way secrets reach a Player on purpose. */
export interface Snapshot {
  /** Milliseconds since the epoch, by the Moderator's clock. */
  readonly madeAt: number;
  readonly phase?: Phase;
  readonly seats: readonly SnapshotSeat[];
}

/** It belongs to the person on the Seat, not to the Seat. */
export interface SeatSnapshot {
  readonly snapshot?: Snapshot;
}

export type SendSnapshot = { type: "sendSnapshot"; seat: SeatId; madeAt: number };

export const noSnapshot = { snapshot: undefined } satisfies SeatSnapshot;

/** Replaces any earlier Snapshot of the Seat. */
export function sendSnapshot(game: Game, { seat, madeAt }: SendSnapshot): Game {
  const snapshot: Snapshot = { madeAt, phase: game.phase, seats: game.seats.map(snapshotSeat(game)) };
  const receiver = game.seats.find((other) => other.id === seat);
  if (receiver === undefined) return game;
  const seats = game.seats.map((other) => (other === receiver ? { ...other, snapshot } : other));
  return recorded({ ...game, seats }, { type: "snapshotSent", playerName: receiver.playerName });
}

function snapshotSeat({ roleSet, rulebook }: Game) {
  const roleName = (id: string | undefined) => roleSet?.roles.find((role) => role.id === id)?.name;
  const teamName = (id: string | undefined) => rulebook?.teams.find((team) => team.id === id)?.name;
  return (seat: Seat): SnapshotSeat => ({
    playerName: seat.playerName,
    trueRole: roleName(seat.trueRole),
    believedRole: seat.believedRole === seat.trueRole ? undefined : roleName(seat.believedRole),
    team: teamName(seat.team),
    believedTeam: seat.believedTeam === seat.team ? undefined : teamName(seat.believedTeam),
    life: lifeOf(seat),
    markers: markersOf(seat).map(({ text }) => text),
  });
}
