// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { TurnRelay } from "../connection/turnRelay";
import type { MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId } from "../media/presence";
import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import type { Game, SeatId } from "../table/game";
import { occupantsOf } from "../table/occupant";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { TalkAction } from "../talk/talkAction";
import { nothingOfTalks } from "../talk/talksView";
import { openDirectSignals } from "./directSignals";
import type { GameStorage, SeatProof } from "./gameStorage";
import {
  writeMessage, type ActionNumber, type ChatPlayerMessage, type ModeratorMessage,
} from "./messages";
import type { ChatNews, SeatedChats } from "./roomChats";
import type { SeatedTalks } from "./roomTalks";
import { openSeatActions } from "./seatActions";
import { openSeatPresences } from "./seatPresences";

/** A page of a Player with a game connection. */
export interface PlayerPage {
  readonly claim: PresenceClaim;
  readonly send: (message: ModeratorMessage) => void;
}

/** The same object from the moment a page gets its Seat, or returns to it, until it loses it. */
export interface SeatedPage extends PlayerPage {
  readonly seat: SeatId;
}

/** What a Seat may know of the game, and what its Player may do in it. */
export interface SeatedGame {
  /** For what else goes by the game. No page may be sent it, only the view of its Seat. */
  readonly current: () => Game;
  /** Undefined for a Seat that is gone. */
  readonly viewOf: (seat: SeatId) => PlayerView | undefined;
  /** Makes this Player the Occupant of the Seat, new or not, and then shows everyone the game. */
  readonly giveSeat: (seat: SeatId, playerName: string) => void;
  /**
   * Returns whether the action changed the game, which then everyone has been shown; otherwise
   * nobody has been.
   */
  readonly act: (seat: SeatId, action: PlayerAction) => boolean;
}

/**
 * Knows which pages have a Seat and what each of them was told, and tells each what its Seat may
 * know: the proof of a Seat it has just got, then the Role Set, the view, the kept Chats, the
 * Roster, the signals held back for it and the Private Talks.
 *
 * It is told the view with every change of the game, and the Role Set, the Roster and the Private
 * Talks only when they are new to it. The kept Chats are told once, and from then on each message
 * and each Envelope once. Only a page that takes part is told of the Private Talks, and one that
 * does so again is told everything of them anew.
 */
export interface SeatedPages {
  readonly connectedSeats: Readable<ReadonlySet<SeatId>>;
  /** For the Moderator's own page. */
  readonly meshTransport: MeshTransport;
  /**
   * Hands the Seat, new or not, to the Player of this page and dismisses its Occupant so far. The
   * others learn of the new Presence after the view that tells of the hand-over.
   */
  readonly admit: (page: PlayerPage, seat: SeatId, playerName: string) => SeatedPage;
  /** Dismisses the page if the proof belongs to no Seat, and returns undefined then. */
  readonly returnToSeat: (page: PlayerPage, proof: SeatProof) => SeatedPage | undefined;
  /** False once the page was dismissed; it gets nothing more then. */
  readonly includes: (page: SeatedPage) => boolean;
  /** For a page that has lost its game connection. */
  readonly leave: (page: SeatedPage) => void;
  /** Shows everyone the game as it is now, and dismisses the pages whose Seat is gone. */
  readonly showGame: () => void;
  /** Takes the action and sees to it that the page gets an answer. */
  readonly act: (page: SeatedPage, number: ActionNumber, action: PlayerAction) => void;
  /** Names the sender, so that no Player can pose as someone else. */
  readonly passOn: (page: SeatedPage, to: PresenceId, signal: string) => void;
  /** Changes nothing for a page that does not take part. */
  readonly talk: (page: SeatedPage, action: TalkAction) => void;
  readonly takeChat: (page: SeatedPage, message: ChatPlayerMessage) => void;
  /** Tells nobody anything from then on, and keeps who took part for when the Room opens again. */
  readonly close: () => void;
}

/** What one page was told, as far as it is not told again. */
interface Told {
  /** The last message of each kind that is sent only when it is new. */
  readonly latest: Map<ModeratorMessage["type"], string>;
  hasKeptChats: boolean;
}

export function openSeatedPages(
  moderator: PresenceId,
  storage: Pick<GameStorage, "seatProofs" | "keepSeatProofs" | "presences" | "keepPresences">,
  clock: Clock,
  turnRelaySetting: Readable<TurnRelay | undefined>,
  game: SeatedGame,
  talks: SeatedTalks,
  chats: SeatedChats,
): SeatedPages {
  let seatProofs = storage.seatProofs();
  const pages = new Map<SeatedPage, Told>();
  const noSeats: ReadonlySet<SeatId> = new Set();
  const connectedSeats = writable(noSeats);
  // a page that was told of no Role Set, or nothing of the talks, takes it that there is nothing
  const noRoleSet = writeMessage({ type: "roleSet" });
  const noTalks = writeMessage({ type: "talks", view: nothingOfTalks });
  const occupants = () => occupantsOf(game.current().seats);
  const presences = openSeatPresences(moderator, storage, clock, turnRelaySetting, occupants);
  const signals = openDirectSignals(moderator, clock, presences, latestPageOf);
  const actions = openSeatActions(clock, game.act, answer);

  function admit(page: PlayerPage, seat: SeatId, playerName: string) {
    dismissOccupantOf(seat);
    presences.end((other) => other === seat);
    const proof = crypto.randomUUID();
    seatProofs = { ...seatProofs, [seat]: proof };
    storage.keepSeatProofs(seatProofs);
    const seatedPage = takeSeat(page, seat);
    seatedPage.send({ type: "seatProof", proof });
    game.giveSeat(seat, playerName);
    return seatedPage;
  }

  function seatedPages() {
    return [...pages.keys()];
  }

  function dismissOccupantOf(seat: SeatId) {
    seatedPages().filter((page) => page.seat === seat).forEach(dismiss);
  }

  function returnToSeat(page: PlayerPage, proof: SeatProof) {
    const seat = Object.keys(seatProofs).find((other) => seatProofs[other] === proof);
    if (seat === undefined) {
      page.send({ type: "seatDeleted" });
      return undefined;
    }
    const seatedPage = takeSeat(page, seat);
    showGameTo(seatedPage);
    followPages();
    return seatedPage;
  }

  function takeSeat({ claim, send }: PlayerPage, seat: SeatId) {
    const page: SeatedPage = { seat, claim, send };
    const latest: Told["latest"] = new Map([["roleSet", noRoleSet], ["talks", noTalks]]);
    pages.set(page, { latest, hasKeptChats: false });
    return page;
  }

  function dismiss(page: SeatedPage) {
    pages.delete(page);
    page.send({ type: "seatDeleted" });
  }

  function leave(page: SeatedPage) {
    if (pages.delete(page)) followPages();
  }

  /**
   * Has to come before the views: the end of a talk is told ahead of them, and the Moderator Chat
   * of the last Occupant must be gone before a new one is told the kept Chats.
   */
  function followGame() {
    const current = game.current();
    talks.followGame();
    chats.followGame(current);
  }

  function showGame() {
    followGame();
    seatedPages().forEach(showGameTo);
    presences.end((seat) => game.viewOf(seat) === undefined);
    followPages();
  }

  function answer(page: SeatedPage) {
    if (pages.has(page)) showGameTo(page);
  }

  function showGameTo(page: SeatedPage) {
    const playerView = game.viewOf(page.seat);
    if (playerView === undefined) {
      dismiss(page);
      return;
    }
    const { roleSet, ...view } = playerView;
    tellIfNew(page, { type: "roleSet", roleSet });
    const lastAction = actions.lastOf(page);
    const moderatorTime = clock.steadyNow();
    page.send({ type: "view", view, lastAction, moderatorTime });
    tellKeptChats(page);
  }

  function tellKeptChats(page: SeatedPage) {
    const told = pages.get(page);
    if (told === undefined || told.hasKeptChats) return;
    told.hasKeptChats = true;
    const messages = chats.keptFor(page.seat);
    page.send({ type: "chats", messages });
  }

  function tellChatNews({ message, isFor }: ChatNews) {
    seatedPages().filter(({ seat }) => isFor(seat)).forEach((page) => page.send(message));
  }

  function followPages() {
    const now = seatedPages();
    const claims = now.map(({ seat, claim }) => ({ ...claim, seat }));
    presences.follow(claims);
    // also when it stayed as it was, for a page that is new to it
    tellRoster();
    signals.sendHeld();
    followTalkers();
    const seats = now.map(({ seat }) => seat);
    const distinctSeats = new Set(seats);
    connectedSeats.set(distinctSeats);
  }

  function tellRoster() {
    const roster = get(presences.roster);
    seatedPages().forEach((page) => tellIfNew(page, { type: "roster", roster }));
  }

  function followTalkers() {
    pages.forEach(({ latest }, page) => {
      if (!takesPart(page)) latest.set("talks", noTalks);
    });
    const talkers = seatedPages().filter(takesPart);
    talks.followPages(talkers);
  }

  function tellTalks() {
    seatedPages().filter(takesPart).forEach((page) => {
      const view = talks.viewOf(page.seat);
      tellIfNew(page, { type: "talks", view });
    });
  }

  function tellIfNew(page: SeatedPage, message: ModeratorMessage) {
    const text = writeMessage(message);
    const latest = pages.get(page)?.latest;
    if (latest === undefined || latest.get(message.type) === text) return;
    latest.set(message.type, text);
    page.send(message);
  }

  /**
   * Undefined for a page replaced by a later one, or one whose claim is refused because it belongs
   * to another Seat.
   */
  function presenceAt({ seat, claim }: SeatedPage): PresenceId | undefined {
    return presences.includesAt(claim.id, seat) ? claim.id : undefined;
  }

  function latestPageOf(id: PresenceId) {
    return seatedPages().findLast((page) => presenceAt(page) === id);
  }

  /**
   * True for one page of a Seat at most. False for one replaced by a later one, one whose claim is
   * refused because it belongs to another Seat, and an old connection of a page that has returned
   * before its loss was noticed.
   */
  function takesPart(page: SeatedPage) {
    const id = presenceAt(page);
    return id !== undefined && latestPageOf(id) === page;
  }

  function passOn(page: SeatedPage, to: PresenceId, signal: string) {
    const from = presenceAt(page);
    if (from !== undefined) signals.passOn(page.seat, { to, from, signal });
  }

  function talk(page: SeatedPage, action: TalkAction) {
    if (takesPart(page)) talks.act(page.seat, action);
  }

  function takeChat(page: SeatedPage, message: ChatPlayerMessage) {
    const reply = chats.take(page.seat, message);
    if (reply !== undefined) page.send(reply);
  }

  function close() {
    presences.close();
    talks.close();
    pages.clear();
    connectedSeats.set(noSeats);
  }

  followGame();
  talks.onChange(tellTalks);
  chats.onNews(tellChatNews);
  // an older page of a Seat may take part again without any news of a page
  presences.roster.subscribe(() => {
    tellRoster();
    followTalkers();
  });

  return {
    connectedSeats,
    meshTransport: {
      roster: presences.roster,
      sendSignal: (to, signal) => signals.send({ to, from: moderator, signal }),
      onSignal: signals.onSignalToModerator,
    },
    admit,
    returnToSeat,
    includes: (page) => pages.has(page),
    leave,
    showGame,
    act: actions.take,
    passOn,
    talk,
    takeChat,
    close,
  };
}
