// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { gameFacts } from "../media/gameFacts";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh, type OtherMedia } from "../media/mesh";
import { emptyGame, emptySeat, handOversOf, type Game, type SeatId } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import {
  abortVoteInTurn, closeVoteInTime, runningTimetable, type StartVote,
} from "../table/nomination";
import { theModerator } from "../table/person";
import { applyPlayerAction, type PlayerAction } from "../table/playerAction";
import { viewFor } from "../table/playerView";
import type { Random } from "../table/random";
import { giveSeat, seatPlayer } from "../table/seats";
import { isBeforeFirstLock, type Timetable } from "../table/timetable";
import { withoutConnection } from "../talk/directConnection";
import type { TalkAction } from "../talk/talkAction";
import { atNextStep } from "./atNextStep";
import type { ChatControls } from "./chatControls";
import type { Clock } from "./clock";
import type { GameStorage } from "./gameStorage";
import { openPagePlace } from "./pagePlace";
import { writable, type Readable } from "./readable";
import { openRoomChats } from "./roomChats";
import { openRoomTalks } from "./roomTalks";
import { openSeatLinks, type Arrival, type ArrivalId } from "./seatLinks";
import type { TalkControls } from "./talkControls";

/** The session itself sets the time at which a vote starts. */
export type TableAction = Exclude<ModeratorAction, StartVote> | Omit<StartVote, "start">;

export interface ModeratorSession extends TalkControls, ChatControls {
  readonly invitation: string;
  readonly game: Readable<Game>;
  /** When the game, the countdown or the Pointer last changed, by the steady clock. */
  readonly tableTime: Readable<number>;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  readonly mesh: MediaMesh;
  /** The direct connections of the table that open from now on use the current TURN relay. */
  readonly turnRelayChanged: () => void;
  /** Gives the arrival a new Seat, or the whole Seat of someone else. */
  readonly admit: (arrival: ArrivalId, seat?: SeatId) => void;
  readonly act: (action: TableAction) => void;
  /** Closes the Room for good: every connected Player is told, and the browser forgets it. */
  readonly leave: () => void;
  /**
   * Closes the Room without a word, so that the Players try to return. After leaving it changes
   * nothing: the news of the closed Room still reaches every connected Player.
   */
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
  let current: Game = abortVoteInTurn({ ...emptyGame, ...storage.game() });
  const game = writable<Game>(current);
  const tableTime = writable(clock.steadyNow());
  let cancelStep = () => {};
  const presence = crypto.randomUUID();
  const seatedGame = { viewOf, act: actAsPlayer, handOversOf: handOversAt };
  const talks = openRoomTalks(clock);
  const chats = openRoomChats(storage, clock);
  const links = openSeatLinks(
    room, storage, clock, seatedGame, talks, chats, presence, currentTurnRelay,
  );
  const mesh = openMediaMesh(presence, links.meshTransport, media, clock);
  const place = openPagePlace(mesh);

  function hasSeat(seat: SeatId) {
    return current.seats.some((other) => other.id === seat);
  }

  function handOversAt(seat: SeatId) {
    const found = current.seats.find((other) => other.id === seat);
    return handOversOf(found);
  }

  /** A vote whose time is over is closed in it, because the timer that closes it may be late. */
  function gameByNow() {
    const now = clock.steadyNow();
    const due = closeVoteInTime(current, now);
    return { now, due };
  }

  function viewOf(seat: SeatId) {
    const { now, due } = gameByNow();
    return hasSeat(seat) ? viewFor(due, seat, now) : undefined;
  }

  function actAsPlayer(seat: SeatId, action: PlayerAction) {
    const { now, due } = gameByNow();
    const next = applyPlayerAction(due, seat, action, now);
    // against what is stored, so that the closing of a vote whose time is over is a change as well
    const isChanged = next !== current;
    if (isChanged) takeOver(next, now);
    return isChanged;
  }

  function change(apply: (game: Game, now: number) => Game) {
    const { now, due } = gameByNow();
    const next = apply(due, now);
    takeOver(next, now);
  }

  function takeOver(next: Game, now: number) {
    current = next;
    storage.keepGame(current);
    tableTime.set(now);
    game.set(current);
    talks.followGame(current);
    chats.followGame(current);
    followGame();
    links.showGame();
    followTimetable(now);
  }

  function followGame() {
    const facts = gameFacts(current);
    place.followGame(facts);
  }

  /** Only shows each step; what counts depends on the time and not on when this happens. */
  function followTimetable(since: number) {
    cancelStep();
    const timetable = runningTimetable(current);
    if (timetable === undefined) return;
    const step = () => takeStep(timetable);
    cancelStep = atNextStep(timetable, since, clock.steadyNow, clock, step);
  }

  /** The Players' pages count down on their own and need a new view only for the votes. */
  function takeStep(timetable: Timetable) {
    const now = clock.steadyNow();
    if (isBeforeFirstLock(timetable, now)) {
      tableTime.set(now);
      followTimetable(now);
    } else {
      change((game) => game);
    }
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
    change((game) => seat === undefined
      ? seatPlayer(game, emptySeat(seatId, playerName))
      : giveSeat(game, seat, playerName));
  }

  function followConnections(others: readonly OtherMedia[]) {
    const missing = withoutConnection(others);
    talks.followMissingConnections(missing);
  }

  function talk(action: TalkAction) {
    talks.act(theModerator, action);
  }

  talks.own.subscribe(place.followTalks);
  mesh.others.subscribe(followConnections);
  talks.followGame(current);
  chats.followGame(current);
  followGame();

  return {
    invitation: room.invitation,
    game,
    tableTime,
    arrivals: links.arrivals,
    connectedSeats: links.connectedSeats,
    mesh,
    talks: talks.own,
    talk,
    ...chats.own,
    turnRelayChanged: links.turnRelayChanged,
    admit,
    act: (action) => change((game, now) => {
      const timed = action.type === "startVote" ? { ...action, start: now } : action;
      return applyModeratorAction(game, timed, random);
    }),
    leave: () => {
      cancelStep();
      mesh.close();
      talks.close();
      storage.forgetRoom();
      links.sayFarewell();
    },
    close: () => {
      cancelStep();
      mesh.close();
      talks.close();
      links.close();
    },
  };
}
