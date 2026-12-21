// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh } from "../media/mesh";
import { emptyGame, emptySeat, type Game, type SeatId } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import { areCamerasHidden, phaseThatCounts } from "../table/phase";
import { currentNomination, movePointer, type Pointer } from "../table/nomination";
import { applyPlayerAction, type PlayerAction } from "../table/playerAction";
import { viewFor } from "../table/playerView";
import type { Random } from "../table/random";
import { giveSeat, seatPlayer } from "../table/seats";
import type { Clock } from "./clock";
import type { GameStorage } from "./gameStorage";
import { writable, type Readable } from "./readable";
import { openSeatLinks, type Arrival, type ArrivalId } from "./seatLinks";

export interface ModeratorSession {
  readonly invitation: string;
  readonly game: Readable<Game>;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  readonly mesh: MediaMesh;
  /** The direct connections of the table that open from now on use the current TURN relay. */
  readonly turnRelayChanged: () => void;
  /** Gives the arrival a new Seat, or the whole Seat of someone else. */
  readonly admit: (arrival: ArrivalId, seat?: SeatId) => void;
  readonly act: (action: ModeratorAction) => void;
  /** Closes the Room for good: every connected Player is told, and the browser forgets it. */
  readonly leave: () => void;
  readonly close: () => void;
}

export function openModeratorSession(
  room: HostedRoom,
  storage: GameStorage,
  clock: Clock,
  random: Random,
  media: MediaAdapters,
  currentTurnRelay: () => TurnRelay | undefined,
): ModeratorSession {
  let current: Game = { ...emptyGame, ...storage.game() };
  const game = writable<Game>(current);
  let pointerStep: { pointer: Pointer; cancel: () => void } | undefined;
  const presence = crypto.randomUUID();
  const seatedGame = { viewOf, act: actAsPlayer };
  const links = openSeatLinks(room, storage, clock, seatedGame, presence, currentTurnRelay);
  const camerasHidden = writable(areCamerasHiddenIn(current));
  const seatCount = writable(current.seats.length);
  const meshTable = { ...links.meshTable, camerasHidden, seatCount, ownSeat: writable(undefined) };
  const mesh = openMediaMesh(presence, meshTable, media, clock);

  function hasSeat(seat: SeatId) {
    return current.seats.some((other) => other.id === seat);
  }

  function viewOf(seat: SeatId) {
    return hasSeat(seat) ? viewFor(current, seat) : undefined;
  }

  function actAsPlayer(seat: SeatId, action: PlayerAction) {
    const next = applyPlayerAction(current, seat, action);
    change(next);
  }

  function change(next: Game) {
    current = next;
    storage.keepGame(next);
    game.set(next);
    camerasHidden.set(areCamerasHiddenIn(next));
    seatCount.set(next.seats.length);
    links.showGame();
    followPointer();
  }

  /** Each Seat the pointer reaches gets the full pace, also after a reload. */
  function followPointer() {
    const pointer = currentNomination(current)?.pointer;
    if (pointerStep?.pointer === pointer) return;
    pointerStep?.cancel();
    pointerStep = pointer && {
      pointer,
      cancel: clock.after(pointer.pace, () => change(movePointer(current))),
    };
  }

  function admit(arrival: ArrivalId, seat?: SeatId) {
    if (seat !== undefined && !hasSeat(seat)) {
      return;
    }
    const seatId = seat ?? crypto.randomUUID();
    const playerName = links.admit(arrival, seatId);
    if (playerName === undefined) {
      return;
    }
    const next = seat === undefined
      ? seatPlayer(current, emptySeat(seatId, playerName))
      : giveSeat(current, seat, playerName);
    change(next);
  }

  followPointer();

  return {
    invitation: room.invitation,
    game,
    arrivals: links.arrivals,
    connectedSeats: links.connectedSeats,
    mesh,
    turnRelayChanged: links.turnRelayChanged,
    admit,
    act: (action) => {
      const next = applyModeratorAction(current, action, random);
      change(next);
    },
    leave: () => {
      pointerStep?.cancel();
      mesh.close();
      storage.forgetRoom();
      links.sayFarewell();
    },
    close: () => {
      pointerStep?.cancel();
      mesh.close();
      links.close();
    },
  };
}

function areCamerasHiddenIn(game: Game): boolean {
  return areCamerasHidden({ phase: phaseThatCounts(game), winner: game.winner });
}
