// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { BrowserStorage } from "../browserStorage";
import type { HostedRoom, JoinedRoom, PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { islandPair } from "../content/testing/islandContent";
import { inMemoryMedia, type InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import type { PresenceClaim } from "../media/presence";
import type { SeatId } from "../table/game";
import type { Clock } from "./clock";
import { gameStorage, type GameStorage } from "./gameStorage";
import { readModeratorMessage, writeMessage, type ModeratorMessage } from "./messages";
import { openModeratorSession, type ModeratorSession } from "./moderatorSession";
import { openPlayerSession, type PlayerSession } from "./playerSession";
import { playerStorage, type PlayerStorage } from "./playerStorage";
import { writable, type Readable } from "./readable";

export function memoryStorage(): BrowserStorage {
  return new BrowserStorage(() => {
    throw new Error("Only the memory is used");
  });
}

export function emptyGameStorage(): GameStorage {
  const storage = memoryStorage();
  return gameStorage(storage);
}

export function emptyPlayerStorage(): PlayerStorage {
  const storage = memoryStorage();
  return playerStorage(storage, "in-memory");
}

/** Like localStorage: one store for all tabs, and an event in the tabs that did not write. */
export function tabsOfOneBrowser() {
  const saved = new Map<string, string>();
  const tabs: EventTarget[] = [];
  return () => {
    const tab = new EventTarget();
    tabs.push(tab);
    const tellOthers = (key: string) => {
      const others = tabs.filter((other) => other !== tab);
      others.forEach((other) => other.dispatchEvent(Object.assign(new Event("storage"), { key })));
    };
    const access = {
      get length() {
        return saved.size;
      },
      key: (index: number) => [...saved.keys()][index] ?? null,
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => (saved.set(key, value), tellOthers(key)),
      removeItem: (key: string) => (saved.delete(key), tellOthers(key)),
    };
    const storage = new BrowserStorage(() => access as Storage, tab);
    return playerStorage(storage, "in-memory");
  };
}

/** Time passes only when the test says so. */
export interface FakeClock extends Clock {
  readonly advance: (milliseconds: number) => void;
}

export function fakeClock(): FakeClock {
  let now = 0;
  let waiting: { at: number; callback: () => void }[] = [];
  return {
    now: () => now,
    steadyNow: () => now,
    after: (milliseconds, callback) => {
      const entry = { at: now + milliseconds, callback };
      waiting.push(entry);
      return () => {
        waiting = waiting.filter((other) => other !== entry);
      };
    },
    advance: (milliseconds) => {
      const until = now + milliseconds;
      for (;;) {
        const due = waiting.filter((entry) => entry.at <= until).sort((a, b) => a.at - b.at)[0];
        if (due === undefined) break;
        waiting = waiting.filter((entry) => entry !== due);
        now = due.at;
        due.callback();
      }
      now = until;
    },
  };
}

/** The clock of another page, which runs alongside but shows another time. */
export function clockOffBy(clock: Clock, milliseconds: () => number): Clock {
  return {
    ...clock,
    now: () => clock.now() + milliseconds(),
    steadyNow: () => clock.steadyNow() + milliseconds(),
  };
}

/** The clock of a page whose system clock is corrected by so much. */
export function clockCorrectedBy(clock: Clock, milliseconds: () => number): Clock {
  return { ...clock, now: () => clock.now() + milliseconds() };
}

/** The clock of a page in a hidden tab, whose timers the browser holds back. */
export function clockWithLateTimers(clock: Clock, lateness: number): Clock {
  return {
    ...clock, after: (delay, callback) => clock.after(delay + lateness, callback),
  };
}

/** The in-memory Room delivers in microtasks, all of which run before the next timer. */
export function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** The clock of a page whose timers cut fractions and fire 1 ms early on top, as in a browser. */
export function clockWithEarlyTimers(clock: Clock): Clock {
  return {
    ...clock,
    after: (delay, callback) => clock.after(Math.max(1, Math.floor(delay) - 1), callback),
  };
}

/** Lets time pass, and delivers what is under way before and after it. */
export function passing(clock: FakeClock) {
  return async (milliseconds: number) => {
    await everythingDelivered();
    clock.advance(milliseconds);
    await everythingDelivered();
  };
}

export const moderatorName = "Moderator";

/** Shared, so that everyone finds each other unless a test sets up its own. */
export const sharedMedia = inMemoryMedia();

export function moderatorOf(
  room: HostedRoom,
  storage = emptyGameStorage(),
  clock: Clock = fakeClock(),
  network: InMemoryNetwork = sharedMedia,
  turnRelaySetting: Readable<TurnRelay | undefined> = writable(undefined),
) {
  const media = network.adaptersOf(moderatorName);
  return openModeratorSession(room, storage, clock, () => 0, media, turnRelaySetting);
}

export function playerOf(
  room: JoinedRoom,
  playerName: string,
  storage = emptyPlayerStorage(),
  clock: Clock = fakeClock(),
  network: InMemoryNetwork = sharedMedia,
) {
  const media = network.adaptersOf(playerName);
  return openPlayerSession(room, storage, playerName, clock, media);
}

/** Gives a Seat to everyone who waits for one, and returns all Seats. */
export function seatEveryone(moderator: ModeratorSession): SeatId[] {
  get(moderator.arrivals).forEach(({ id }) => moderator.admit(id));
  return get(moderator.game).seats.map(({ id }) => id);
}

/** From then on Players can be nominated. */
export function beginFirstDay(
  moderator: ModeratorSession, rulebook = islandPair().rulebook,
) {
  const { roleSet } = islandPair();
  moderator.act({ type: "chooseGame", rulebook, roleSet });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
}

/** Clicks in the Nomination as the Player sees it. */
export function raise(player: PlayerSession, raised: boolean) {
  const attempt = get(player.view)?.nomination?.attempt ?? 0;
  player.act({ type: "raiseHand", raised, attempt });
}

/** Whether the Player sees their own hand raised. */
export function handOf(player: PlayerSession) {
  const view = get(player.view);
  return view?.nomination?.hands.includes(view.ownSeat);
}

/**
 * A game connection over which the test takes every message first; the page gets those that are
 * passed on.
 */
export function intercepted(
  room: JoinedRoom, take: (message: ModeratorMessage | undefined, passOn: () => void) => void,
): JoinedRoom {
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      const message = readModeratorMessage(text);
      take(message, () => listener(text));
    });
    return { ...link, onMessage };
  };
  return { ...room, connect };
}

/** Collects everything the pages that join by it send to the Moderator. */
export function recordingSent(room: JoinedRoom, sent: string[]): JoinedRoom {
  const connect = async () => {
    const link = await room.connect();
    return { ...link, send: (text: string) => (sent.push(text), link.send(text)) };
  };
  return { ...room, connect };
}

/** Counts the views that reach the pages that join by it. */
export function countingViews(room: JoinedRoom) {
  let count = 0;
  const line = intercepted(room, (message, passOn) => {
    if (message?.type === "view") count += 1;
    passOn();
  });
  return { room: line, views: () => count };
}

/** Counts how often the game is stored. */
export function countingGames(storage: GameStorage) {
  let count = 0;
  const keepGame: GameStorage["keepGame"] = (game) => {
    count += 1;
    storage.keepGame(game);
  };
  return { storage: { ...storage, keepGame }, kept: () => count };
}

/** For tests that speak for the browser of a Player. By default nobody waits for its signals. */
export function helloOf(
  playerName: string, presence: PresenceClaim = { id: `!${playerName}`, openedAt: 0 },
) {
  return writeMessage({ type: "hello", playerName, presence });
}
