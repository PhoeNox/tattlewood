// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { HostedRoom } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { gameFacts } from "../media/gameFacts";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh, type OtherMedia } from "../media/mesh";
import type { Clock } from "../shared/clock";
import type { Readable } from "../shared/readable";
import type { Game, SeatId } from "../table/game";
import type { Random } from "../table/random";
import { mayRecall } from "../table/stage";
import { withoutConnection } from "../talk/directConnection";
import { awayFromTable, type TalksView } from "../talk/talksView";
import type { ChatControls } from "./chatControls";
import type { GameStorage } from "./gameStorage";
import { openPagePlace } from "./pagePlace";
import { openRoomChats } from "./roomChats";
import { openRoomGame, type GameControls } from "./roomGame";
import { openRoomTalks } from "./roomTalks";
import { openSeatedPages } from "./seatedPages";
import { openSeatLinks, type Arrival, type ArrivalId } from "./seatLinks";
import { openTableNotice, type NoticeControls } from "./tableNotice";
import type { TalkControls } from "./talkControls";

export interface ModeratorSession
  extends GameControls, TalkControls, ChatControls, NoticeControls {
  readonly invitation: string;
  readonly arrivals: Readable<readonly Arrival[]>;
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  readonly mesh: MediaMesh;
  /**
   * Asks everyone back to the table and stops the Timer; the Private Talks stay as they are.
   * Changes nothing other than by day of a running game.
   */
  readonly recall: () => void;
  /** Gives the arrival a new Seat, or the whole Seat of someone else. */
  readonly admit: (arrival: ArrivalId, seat?: SeatId) => void;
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
  /** A change counts for every direct connection of the table that opens from then on. */
  turnRelaySetting: Readable<TurnRelay | undefined>,
): ModeratorSession {
  const presence = crypto.randomUUID();
  const game = openRoomGame(storage, clock, random);
  const talks = openRoomTalks(clock, game.current);
  const chats = openRoomChats(storage, clock);
  const pages = openSeatedPages(presence, storage, clock, turnRelaySetting, game, talks, chats);
  const links = openSeatLinks(room, clock, pages, game.timeToTell);
  const mesh = openMediaMesh(presence, pages.meshTransport, media, clock);
  const place = openPagePlace(mesh);
  const tableNotice = openTableNotice(clock, {
    catchUp: game.catchUp, isTimerCertain: () => true,
  });

  function followGame(current: Game) {
    const facts = gameFacts(current);
    place.followGame(facts);
  }

  function admit(arrival: ArrivalId, seat?: SeatId) {
    const { seats } = game.current();
    const isGone = seat !== undefined && !seats.some(({ id }) => id === seat);
    if (isGone) return;
    const seatId = seat ?? crypto.randomUUID();
    links.admit(arrival, seatId);
  }

  /** Told ahead of the change, so that no page takes the stopped Timer for one that is over. */
  function recall() {
    if (!mayRecall(game.current())) return;
    tableNotice.silenceTimer();
    tableNotice.showRecall();
    pages.recall();
    game.own.act({ type: "stopTimer" });
  }

  function followConnections(others: readonly OtherMedia[]) {
    const missing = withoutConnection(others);
    talks.followMissingConnections(missing);
  }

  /** By night as well, since the Moderator knows of every talk. */
  function followTalkers(view: TalksView) {
    const away = awayFromTable(view);
    game.followTalkers([...away]);
  }

  talks.own.talks.subscribe(place.followTalks);
  talks.own.talks.subscribe(followTalkers);
  mesh.others.subscribe(followConnections);
  game.own.game.subscribe(followGame);
  game.own.game.subscribe(({ timer }) => tableNotice.followTimer(timer));

  return {
    invitation: room.invitation,
    arrivals: links.arrivals,
    connectedSeats: pages.connectedSeats,
    mesh,
    ...game.own,
    ...talks.own,
    ...chats.own,
    ...tableNotice.controls,
    recall,
    admit,
    leave: () => {
      game.close();
      tableNotice.close();
      mesh.close();
      storage.forgetRoom();
      links.sayFarewell();
    },
    close: () => {
      game.close();
      tableNotice.close();
      mesh.close();
      links.close();
    },
  };
}
