// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import { islandPair } from "../content/testing/islandContent";
import type { GameStorage } from "./gameStorage";
import { readModeratorMessage } from "./messages";
import type { PlayerSession } from "./playerSession";
import { ACTION_LIMIT } from "./seatActions";
import {
  clockWithLateTimers, emptyGameStorage, emptyPlayerStorage, everythingDelivered, fakeClock,
  moderatorOf, playerOf,
} from "./sessions.fixtures";

/** Counts the views that reach the pages that join by it. */
function countingViews(room: JoinedRoom) {
  let count = 0;
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      if (readModeratorMessage(text)?.type === "view") count += 1;
      listener(text);
    });
    return { ...link, onMessage };
  };
  return { room: { ...room, connect }, views: () => count };
}

/** Counts how often the game is stored. */
function countingGames(storage: GameStorage) {
  let count = 0;
  const keepGame: GameStorage["keepGame"] = (game) => {
    count += 1;
    storage.keepGame(game);
  };
  return { storage: { ...storage, keepGame }, kept: () => count };
}

/** Anna and Ben are seated on the first day, with no Nomination yet. */
async function tableOfTwo({ moderatorsTimersLateBy = 0 } = {}) {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const gameStorage = countingGames(emptyGameStorage());
  const moderatorsClock = clockWithLateTimers(clock, moderatorsTimersLateBy);
  const moderator = moderatorOf(room.host(), gameStorage.storage, moderatorsClock);
  const annasRoom = countingViews(room.join());
  const bensRoom = countingViews(room.join());
  const annasStorage = emptyPlayerStorage();
  const anna = playerOf(annasRoom.room, "Anna", annasStorage, clock);
  const ben = playerOf(bensRoom.room, "Ben", undefined, clock);
  await everythingDelivered();
  get(moderator.arrivals).forEach(({ id }) => moderator.admit(id));
  const [annaSeat] = get(moderator.game).seats.map(({ id }) => id);
  const { rulebook, roleSet } = islandPair();
  moderator.act({ type: "chooseGame", rulebook, roleSet });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  const pass = async (milliseconds: number) => {
    await everythingDelivered();
    clock.advance(milliseconds);
    await everythingDelivered();
  };
  /** Anna's Seat on another page of hers, such as after a reload. */
  const annasOtherPage = () => playerOf(annasRoom.room, "Anna", annasStorage, clock);
  await everythingDelivered();
  return {
    moderator, gameStorage, annasRoom, bensRoom, anna, annasOtherPage, ben, annaSeat, pass,
  };
}

function raise(player: PlayerSession, raised: boolean) {
  player.act({ type: "raiseHand", raised });
}

/** Raises and lowers the hand in turn, each time with effect. */
function changeMind(player: PlayerSession, times: number) {
  for (let done = 0; done < times; done += 1) raise(player, done % 2 === 0);
}

test("an action that changes nothing is not stored, and only its Player is answered", async () => {
  const { gameStorage, annasRoom, bensRoom, anna } = await tableOfTwo();
  const kept = gameStorage.kept();
  const annasViews = annasRoom.views();
  const bensViews = bensRoom.views();

  anna.act({ type: "raiseHand", raised: true });
  await everythingDelivered();

  expect(gameStorage.kept()).toBe(kept);
  expect(bensRoom.views()).toBe(bensViews);
  expect(annasRoom.views()).toBe(annasViews + 1);
});

test("a vote whose time is over closes and is shown to everyone, although the action that arrives changes nothing", async () => {
  const table = await tableOfTwo({ moderatorsTimersLateBy: 900 });
  const { moderator, gameStorage, anna, ben, annaSeat, pass } = table;
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  moderator.act({ type: "startVote", pace: 1000 });
  await pass(5_250);
  const kept = gameStorage.kept();

  anna.act({ type: "raiseHand", raised: true });
  await everythingDelivered();

  expect(gameStorage.kept()).toBe(kept + 1);
  expect(get(moderator.game).nominations[0].state).toBe("closed");
  expect(get(anna.view)?.nomination?.state).toBe("closed");
  expect(get(ben.view)?.nomination?.state).toBe("closed");
});

test("a Seat may act only so often within a period, whichever page it uses", async () => {
  const table = await tableOfTwo();
  const { moderator, gameStorage, bensRoom, anna, annasOtherPage, annaSeat, pass } = table;
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  await everythingDelivered();
  const kept = gameStorage.kept();
  const bensViews = bensRoom.views();

  changeMind(anna, 3 * ACTION_LIMIT.uses);
  await everythingDelivered();
  const otherPage = annasOtherPage();
  await everythingDelivered();
  const viewsOfTheReturn = 1;
  changeMind(otherPage, 3 * ACTION_LIMIT.uses);
  await everythingDelivered();

  expect(gameStorage.kept()).toBe(kept + ACTION_LIMIT.uses);
  expect(bensRoom.views()).toBeLessThanOrEqual(bensViews + ACTION_LIMIT.uses + viewsOfTheReturn);

  await pass(ACTION_LIMIT.milliseconds);
  raise(otherPage, true);
  await everythingDelivered();
  expect(gameStorage.kept()).toBe(kept + ACTION_LIMIT.uses + 1);
});

function handOf(player: PlayerSession) {
  const view = get(player.view);
  return view?.nomination?.hands.includes(view.ownSeat);
}

test("after a burst beyond the limit the page shows the hand as the Moderator has it, told by one answer", async () => {
  const { moderator, annasRoom, anna, annaSeat, pass } = await tableOfTwo();
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  await everythingDelivered();
  const annasViews = annasRoom.views();

  // an even number leaves the hand down, and the last click beyond the limit would raise it
  changeMind(anna, 5 * ACTION_LIMIT.uses);
  raise(anna, true);
  await everythingDelivered();
  expect(handOf(anna)).toBe(true);
  await pass(ACTION_LIMIT.milliseconds);

  expect(handOf(anna)).toBe(false);
  expect(get(moderator.game).nominations[0].votes).toContainEqual(
    { seat: annaSeat, raised: false, weight: 1 },
  );
  expect(annasRoom.views()).toBe(annasViews + ACTION_LIMIT.uses + 1);
});

test("raising and lowering the hand at a brisk pace counts every time", async () => {
  const { moderator, anna, annaSeat, pass } = await tableOfTwo();
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  await everythingDelivered();

  for (let done = 0; done < 3 * ACTION_LIMIT.uses; done += 1) {
    const raised = done % 2 === 0;
    raise(anna, raised);
    await pass(200);
    expect(get(moderator.game).nominations[0].votes).toContainEqual(
      { seat: annaSeat, raised, weight: 1 },
    );
  }
});

test("the limit is over with its period, also when the timers of the Moderator are late", async () => {
  const table = await tableOfTwo({ moderatorsTimersLateBy: 60_000 });
  const { moderator, anna, annaSeat, pass } = table;
  moderator.act({ type: "nominate", nominator: annaSeat, nominee: annaSeat });
  await everythingDelivered();
  changeMind(anna, ACTION_LIMIT.uses);
  await pass(ACTION_LIMIT.milliseconds);

  raise(anna, true);
  await everythingDelivered();

  expect(get(moderator.game).nominations[0].votes).toContainEqual(
    { seat: annaSeat, raised: true, weight: 1 },
  );
});
