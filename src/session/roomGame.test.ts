// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { defaultChatSettings } from "../content/chatSettings";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import type { Clock } from "../shared/clock";
import {
  clockWithEarlyTimers, clockWithLateTimers, fakeClock,
} from "../shared/fakeClock.fixtures";
import type { Game, SeatId } from "../table/game";
import type { ModeratorAction } from "../table/moderatorAction";
import { tonightsOrder } from "../table/nightOrder";
import { closedNominations, currentNomination } from "../table/nomination";
import { phaseThatCounts } from "../table/stage";
import { openRoomGame, type RoomGame, type TableAction } from "./roomGame";
import { countingGames, emptyGameStorage } from "./sessions.fixtures";

const LATENESS_MS = 900;
const lateTimers = (clock: Clock) => clockWithLateTimers(clock, LATENESS_MS);

function raise(game: RoomGame, seat: SeatId, raised = true) {
  const { voteAttempt } = game.current();
  return game.act(seat, { type: "raiseHand", raised, attempt: voteAttempt });
}

/** On the first day Anna has nominated Ben, whose Seat Clara's follows. */
function tableOfThree({
  clockOf = (clock: Clock) => clock, rulebook = islandPair().rulebook,
} = {}) {
  const clock = fakeClock();
  const { storage, kept } = countingGames(emptyGameStorage());
  const open = () => {
    const roomClock = clockOf(clock);
    return openRoomGame(storage, roomClock, () => 0);
  };
  const game = open();
  ["anna", "ben", "clara"].forEach((seat) => game.giveSeat(seat, `Player ${seat}`));
  const { roleSet } = islandPair();
  game.own.act({ type: "chooseGame", rulebook, roleSet });
  game.own.act({ type: "showRoles" });
  game.own.act({ type: "nextPhase" });
  game.own.act({ type: "nominate", nominator: "anna", nominee: "ben" });

  let published = 0;
  game.own.game.subscribe(() => (published += 1));
  let told = 0;
  game.onChange(() => (told += 1));
  const counts = () => [kept(), published, told];
  let before = counts();
  /** How often the game was stored, published and told of since the last call. */
  const news = () => {
    const now = counts();
    const since = now.map((count, index) => count - before[index]);
    before = now;
    return since;
  };
  news();
  return { clock, game, open, news };
}

/**
 * Clara has raised her hand in the Vote. The Pointer reaches her after 4 seconds, Anna after 5 and
 * Ben after 6.
 */
function tableInVote(setup?: Parameters<typeof tableOfThree>[0]) {
  const table = tableOfThree(setup);
  table.game.own.act({ type: "startVote", pace: 1000 });
  raise(table.game, "clara");
  table.news();
  return table;
}

function nominationIn(game: Game) {
  return currentNomination(game, Infinity);
}

test("the game is stored before anyone is told of it", () => {
  const storage = emptyGameStorage();
  const game = openRoomGame(storage, fakeClock(), () => 0);
  const storedSeats: (number | undefined)[] = [];
  const look = () => {
    const stored = storage.game();
    storedSeats.push(stored?.seats.length);
  };
  game.own.game.subscribe(look);
  game.onChange(look);

  game.giveSeat("anna", "Anna");

  expect(storedSeats).toEqual([undefined, 1, 1]);
});

test("an action of a Player that changes nothing is reported as such, and neither stored nor told", () => {
  const { game, news } = tableInVote();

  expect(raise(game, "anna")).toBe(true);
  expect(news()).toEqual([1, 1, 1]);

  const outdated = { type: "raiseHand", raised: false, attempt: 0 } as const;
  expect(game.act("anna", outdated)).toBe(false);
  expect(news()).toEqual([0, 0, 0]);
});

test("the countdown moves only the time, while each lock and the end of the vote store and tell the game exactly once, also when all timers fire a bit early", () => {
  const { clock, game, news } = tableOfThree({ clockOf: clockWithEarlyTimers });
  clock.advance(0.4);
  game.own.act({ type: "startVote", pace: 1000 });
  raise(game, "clara");
  news();

  clock.advance(3_999);
  expect(get(game.own.tableTime)).toBeCloseTo(3_000.4);
  expect(news()).toEqual([0, 0, 0]);
  for (const untilNextStep of [3, 1_000, 1_000, 250]) {
    clock.advance(untilNextStep);
    expect(news()).toEqual([1, 1, 1]);
  }
  clock.advance(5_000);

  expect(news()).toEqual([0, 0, 0]);
  expect(nominationIn(get(game.own.game))).toMatchObject({ state: "closed", votes: 1 });
});

test("before a late timer, a vote whose time is over is closed in every view, and any action of a Player closes it for everyone", () => {
  const { clock, game, news } = tableInVote({ clockOf: lateTimers });
  const stateInView = () => game.viewOf("anna")?.nomination?.state;

  clock.advance(6_249);
  expect(stateInView()).toBe("voting");
  clock.advance(1);
  expect(stateInView()).toBe("closed");

  news();
  expect(raise(game, "anna")).toBe(true);
  expect(news()).toEqual([1, 1, 1]);
  expect(nominationIn(get(game.own.game))?.state).toBe("closed");
});

test.each<{ change: string; action: ModeratorAction }>([
  { change: "cancels the Nomination", action: { type: "cancelNomination" } },
  { change: "enters a death", action: { type: "changeLife", seat: "clara", life: "dead" } },
])("a vote whose time is over counts as it stood by then, also when the Moderator $change before a late timer", ({ action }) => {
  const { clock, game } = tableInVote({ clockOf: lateTimers });
  clock.advance(6_250);

  game.own.act(action);

  const closed = closedNominations(get(game.own.game));
  expect(closed).toMatchObject([{ votes: 1, needed: 2, hands: [{ playerName: "Player clara" }] }]);
});

test("an aborted vote does not count, and its time changes nothing any more", () => {
  const { clock, game, news } = tableInVote();
  clock.advance(4_000);
  game.own.act({ type: "abortVote" });
  news();

  clock.advance(10_000);

  expect(news()).toEqual([0, 0, 0]);
  expect(nominationIn(game.current())).toMatchObject({ state: "entered", hands: [] });
});

test("opening the game again aborts a running vote in turn, and the Nomination stands", () => {
  const { clock, game, open } = tableInVote();
  clock.advance(4_000);
  game.close();

  const reopened = open();
  clock.advance(10_000);

  expect(nominationIn(reopened.current())).toMatchObject({
    state: "entered", nominee: { seat: "ben" }, hands: [],
  });
});

test("opening the game again leaves a vote taken all at once open", () => {
  const rulebook = votingAllAtOnce(islandPair().rulebook);
  const { clock, game, open } = tableInVote({ rulebook });
  game.close();

  const reopened = open();
  clock.advance(10_000);

  expect(nominationIn(reopened.current())).toMatchObject({
    state: "voting", hands: [{ seat: "clara" }], votes: 1,
  });
});

test("a Timer runs on through a Nomination and a Vote, until the Moderator stops it or a Phase or a new game begins", () => {
  const { clock, game } = tableOfThree();
  const start = { type: "startTimer", minutes: 5, message: "Come back" } as const;
  const timerAfter = (...actions: TableAction[]) => {
    actions.forEach(game.own.act);
    return game.viewOf("anna")?.timer;
  };
  timerAfter({ ...start, minutes: 10 });
  clock.advance(1_000);
  const started = { end: 301_000, message: "Come back" };

  expect(timerAfter(start)).toMatchObject(started);
  expect(timerAfter({ type: "startVote", pace: 1000 })).toMatchObject(started);
  expect(timerAfter({ type: "cancelNomination" })).toMatchObject(started);

  expect(timerAfter({ type: "stopTimer" })).toBeUndefined();
  expect(timerAfter(start, { type: "nextPhase" })).toBeUndefined();
  expect(timerAfter(start, { type: "newGame" })).toBeUndefined();
  expect(timerAfter(start, { type: "chooseGame", ...islandPair() })).toBeUndefined();
});

test("a Timer that is over changes nothing in the game", () => {
  const { clock, game, news } = tableOfThree();
  game.own.act({ type: "startTimer", minutes: 1, message: "" });
  news();

  clock.advance(120_000);

  expect(news()).toEqual([0, 0, 0]);
  expect(game.viewOf("anna")?.timer).toMatchObject({ end: 60_000, message: "" });
});

test("a game kept by an earlier version gains the fields it lacks", () => {
  const storage = emptyGameStorage();
  const earlierGame = { seats: [{ id: "s1", playerName: "Anna" }], rolesShown: false };
  storage.keepGame(earlierGame as unknown as Game);
  const game = openRoomGame(storage, fakeClock(), () => 0);
  const opened = game.current();

  game.own.act({ type: "newGame" });

  expect(opened).toMatchObject({ chatSettings: defaultChatSettings, wishesToSpeak: [] });
  expect(game.current()).toMatchObject({ gameNumber: 2, everythingRevealed: false });
});

test("a stored game opens on the day it had reached and goes on from there", () => {
  const storage = emptyGameStorage();
  const seats = [{ id: "s1", playerName: "Anna" }, { id: "s2", playerName: "Ben" }];
  const secondDay = {
    gameNumber: 1,
    seatingNumber: 2,
    ...islandPair(),
    seats,
    rolesShown: true,
    everythingRevealed: false,
    phase: { kind: "day", number: 2 },
    nightProgress: [],
    nominations: [{
      day: 2, nominator: "s1", nominee: "s2", state: "entered", votes: [],
      names: { s1: "Anna", s2: "Ben" },
    }],
    voteAttempt: 1,
    wishesToSpeak: ["s2"],
    history: [],
    chatSettings: defaultChatSettings,
  } as const;
  storage.keepGame(secondDay);

  const game = openRoomGame(storage, fakeClock(), () => 0);
  const opened = game.current();
  game.own.act({ type: "nextPhase" });
  const next = game.current();

  expect(nominationIn(opened)).toMatchObject({ state: "entered" });
  expect(phaseThatCounts(next)).toEqual({ kind: "night", number: 3 });
  expect(next.wishesToSpeak).toEqual(["s2"]);
  expect(tonightsOrder(next)).not.toEqual([]);
});
