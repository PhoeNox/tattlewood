// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { TurnRelay } from "../connection/turnRelay";
import { islandPair } from "../content/testing/islandContent";
import type { PresenceId } from "../media/presence";
import { chooseGame } from "../table/chooseGame";
import { emptyGame, emptySeat, type Game, type SeatId } from "../table/game";
import { theModerator } from "../table/person";
import { viewFor } from "../table/playerView";
import { deleteSeat, giveSeat, moveSeat, seatPlayer } from "../table/seats";
import { nothingOfTalks } from "../talk/talksView";
import { SIGNAL_LIMIT } from "./directSignals";
import type { SeatProof } from "./gameStorage";
import type { ModeratorMessage } from "./messages";
import { writable } from "./readable";
import { openRoomChats } from "./roomChats";
import { openRoomTalks } from "./roomTalks";
import {
  openSeatedPages, type PlayerPage, type SeatedGame, type SeatedPage,
} from "./seatedPages";
import { emptyGameStorage, fakeClock } from "./sessions.fixtures";

const anna = { id: "anna", seat: "first" };
const ben = { id: "ben", seat: "second" };
const clara = { id: "clara", seat: "third" };

/** The game and the pages of its Seats, which record everything they are sent. */
function openTable() {
  const clock = fakeClock();
  const storage = emptyGameStorage();
  const turnRelaySetting = writable<TurnRelay | undefined>(undefined);
  let game = emptyGame;
  const hasSeat = (seat: SeatId) => game.seats.some(({ id }) => id === seat);
  const viewOf = (seat: SeatId) => {
    const now = clock.steadyNow();
    return hasSeat(seat) ? viewFor(game, seat, now) : undefined;
  };
  const seatedGame: SeatedGame = {
    current: () => game,
    viewOf,
    giveSeat: (seat, playerName) => {
      const newSeat = emptySeat(seat, playerName);
      change(hasSeat(seat) ? giveSeat(game, seat, playerName) : seatPlayer(game, newSeat));
    },
    act: () => false,
  };
  const talks = openRoomTalks(clock, seatedGame.current);
  const chats = openRoomChats(storage, clock);
  const pages = openSeatedPages(
    "moderator", storage, clock, turnRelaySetting, seatedGame, talks, chats,
  );
  const heardByModerator: { from: PresenceId; signal: string }[] = [];
  pages.meshTransport.onSignal((from, signal) => heardByModerator.push({ from, signal }));

  function change(next: Game) {
    game = next;
    pages.showGame();
  }

  function openPage(id: PresenceId) {
    const received: ModeratorMessage[] = [];
    const page: PlayerPage = {
      claim: { id, openedAt: clock.now() },
      send: (message) => received.push(message),
    };
    return { received, page };
  }

  function controlsOf(received: readonly ModeratorMessage[], page: SeatedPage | undefined) {
    return {
      heard: () => received.filter((message) => message.type === "signal"),
      signal: (to: PresenceId, signal: string) => pages.passOn(page!, to, signal),
      disconnect: () => pages.leave(page!),
    };
  }

  /** Gives the Seat to the Player of a page that has waited for one. */
  function admit({ id, seat }: { id: PresenceId; seat: SeatId }) {
    const { received, page } = openPage(id);
    const seatedPage = pages.admit(page, seat, `Player ${id}`);
    const { proof } = received.find((message) => message.type === "seatProof")!;
    return { received, proof, ...controlsOf(received, seatedPage) };
  }

  /** Connects the page again if it was there before, or another one of the same browser. */
  function comeBack(id: PresenceId, proof: SeatProof) {
    const { received, page } = openPage(id);
    const seatedPage = pages.returnToSeat(page, proof);
    return { received, ...controlsOf(received, seatedPage) };
  }

  /** The Role Set is told apart from the view, because of its long texts. */
  function shownAt(seat: SeatId) {
    const { roleSet, ...view } = viewOf(seat)!;
    const moderatorTime = clock.steadyNow();
    return {
      roleSet: { type: "roleSet", roleSet },
      view: { type: "view", view, lastAction: 0, moderatorTime },
    };
  }

  return {
    clock,
    turnRelaySetting,
    heardByModerator,
    sendAsModerator: pages.meshTransport.sendSignal,
    change: (apply: (game: Game) => Game) => change(apply(game)),
    admit,
    comeBack,
    shownAt,
  };
}

function chooseIsland(game: Game) {
  const pair = islandPair();
  return chooseGame(game, { type: "chooseGame", ...pair });
}

function rosterOf(...seated: { id: PresenceId; seat: SeatId; handOvers: number }[]) {
  return { type: "roster", roster: { presences: [{ id: "moderator" }, ...seated] } };
}

/** What everyone at the table is told by day while nobody talks in private. */
function talksAmong(...seats: SeatId[]) {
  const connected = [theModerator, ...seats];
  const view = { ...nothingOfTalks, camerasHidden: false, running: [], connected, mayAsk: true };
  return { type: "talks", view };
}

const noChats = { type: "chats", messages: [] };
const seatProof = { type: "seatProof", proof: expect.any(String) as string };

test("a new page gets the proof of its Seat, the Role Set, the view, the kept Chats, the Roster and the Private Talks", () => {
  const { change, admit, shownAt } = openTable();
  change(chooseIsland);

  const { received } = admit(anna);

  const { roleSet, view } = shownAt("first");
  expect(roleSet.roleSet?.roles).toHaveLength(8);
  const roster = rosterOf({ ...anna, handOvers: 0 });
  expect(received).toEqual([seatProof, roleSet, view, noChats, roster, talksAmong("first")]);
});

test("a page that returns is told everything anew, and of the signals held back the latest of each sender", () => {
  const { change, admit, comeBack, sendAsModerator, shownAt } = openTable();
  change(chooseIsland);
  const annasPage = admit(anna);
  const bensPage = admit(ben);
  const clarasPage = admit(clara);
  bensPage.disconnect();
  annasPage.signal("ben", "outdated");
  sendAsModerator("ben", "outdated");
  annasPage.signal("ben", "from Anna");
  sendAsModerator("ben", "from the Moderator");
  clarasPage.signal("ben", "from Clara");

  const returned = comeBack("ben", bensPage.proof);

  const { roleSet, view } = shownAt("second");
  const everything = [
    roleSet,
    view,
    noChats,
    rosterOf(...[anna, ben, clara].map((seated) => ({ ...seated, handOvers: 0 }))),
    { type: "signal", from: "anna", signal: "from Anna" },
    { type: "signal", from: "moderator", signal: "from the Moderator" },
    { type: "signal", from: "clara", signal: "from Clara" },
    talksAmong("first", "third", "second"),
  ];
  expect(returned.received).toEqual(everything);
  comeBack("anna", annasPage.proof);
  expect(returned.received).toEqual([...everything, talksAmong("third", "second", "first")]);
});

test("a page is shown each change of the game, but the Role Set and the Roster only when they are new to it", () => {
  const { change, admit, shownAt, turnRelaySetting } = openTable();
  const { received } = admit(anna);
  const roster = rosterOf({ ...anna, handOvers: 0 });
  const { view } = shownAt("first");
  expect(received).toEqual([seatProof, view, noChats, roster, talksAmong("first")]);
  received.length = 0;

  change(chooseIsland);
  const chosen = shownAt("first");
  change((game) => moveSeat(game, { type: "moveSeat", seat: "first", direction: "clockwise" }));
  const turnRelay = { url: "turn:one.example", username: "table", credential: "one" };
  turnRelaySetting.set(turnRelay);
  turnRelaySetting.set({ ...turnRelay });

  expect(received).toEqual([
    chosen.roleSet,
    chosen.view,
    shownAt("first").view,
    { type: "roster", roster: { ...roster.roster, turnRelay } },
  ]);
});

test("a Seat given to someone else dismisses its Occupant so far, and the others learn of the new Presence only after the view that tells of the hand-over", () => {
  const { clock, change, admit, comeBack, shownAt } = openTable();
  change(chooseIsland);
  const annasPage = admit(anna);
  const bensPage = admit(ben);
  clock.advance(1);
  const annasLaterPage = comeBack("anna's later page", annasPage.proof);
  annasLaterPage.disconnect();
  bensPage.signal("anna's later page", "for Anna");
  annasPage.received.length = 0;
  bensPage.received.length = 0;

  const dorasPage = admit({ id: "dora", seat: "first" });

  const seatedBen = { ...ben, handOvers: 0 };
  const newRoster = rosterOf(seatedBen, { id: "dora", seat: "first", handOvers: 1 });
  const { roleSet, view } = shownAt("first");
  expect(view.view.seats[0]).toMatchObject({ playerName: "Player dora", handOvers: 1 });
  const newTalks = talksAmong("second", "first");
  expect(dorasPage.received).toEqual([seatProof, roleSet, view, noChats, newRoster, newTalks]);
  expect(bensPage.received).toEqual([
    rosterOf(seatedBen), shownAt("second").view, newRoster, newTalks,
  ]);
  change((game) => moveSeat(game, { type: "moveSeat", seat: "first", direction: "clockwise" }));
  expect(annasPage.received).toEqual([{ type: "seatDeleted" }]);
  const annaAgain = comeBack("anna", annasPage.proof);
  expect(annaAgain.received).toEqual([{ type: "seatDeleted" }]);
});

test("a page whose Seat is deleted is dismissed, and the others learn that its Presence is gone", () => {
  const { change, admit, comeBack, shownAt } = openTable();
  const annasPage = admit(anna);
  const bensPage = admit(ben);
  annasPage.received.length = 0;
  bensPage.received.length = 0;

  change((game) => deleteSeat(game, { type: "deleteSeat", seat: "first" }));
  const { view } = shownAt("second");
  change((game) => moveSeat(game, { type: "moveSeat", seat: "second", direction: "clockwise" }));

  expect(annasPage.received).toEqual([{ type: "seatDeleted" }]);
  const roster = rosterOf({ ...ben, handOvers: 0 });
  expect(bensPage.received).toEqual([view, roster, talksAmong("second"), view]);
  const annaAgain = comeBack("anna", annasPage.proof);
  expect(annaAgain.received).toEqual([{ type: "seatDeleted" }]);
});

test("a signal held back is dropped once its sender takes part no more", () => {
  const { clock, admit, comeBack } = openTable();
  admit(clara);
  const annasPage = admit(anna);
  const bensPage = admit(ben);
  bensPage.disconnect();
  annasPage.signal("ben", "from the page before");
  clock.advance(1);
  comeBack("anna reloaded", annasPage.proof);

  const returned = comeBack("ben", bensPage.proof);

  expect(returned.heard()).toEqual([]);
});

test("a Seat may pass on only so many signals to a Presence, whichever page sends them", () => {
  const { clock, admit, comeBack, heardByModerator } = openTable();
  const bensPage = admit(ben);
  const annasPage = admit(anna);
  const flood = (page: Pick<typeof annasPage, "signal">, to: PresenceId) => {
    for (let sent = 0; sent < 2 * SIGNAL_LIMIT.uses; sent += 1) page.signal(to, "offer");
  };

  flood(annasPage, "ben");
  clock.advance(1);
  const reloaded = comeBack("anna reloaded", annasPage.proof);
  flood(reloaded, "ben");
  expect(bensPage.heard()).toHaveLength(SIGNAL_LIMIT.uses);

  flood(reloaded, "moderator");
  expect(heardByModerator).toHaveLength(SIGNAL_LIMIT.uses);

  clock.advance(SIGNAL_LIMIT.milliseconds);
  flood(reloaded, "ben");
  expect(bensPage.heard()).toHaveLength(2 * SIGNAL_LIMIT.uses);
});

test("no Player can pose as someone else", () => {
  const { admit, heardByModerator } = openTable();
  const annasPage = admit(anna);
  const bensPage = admit(ben);
  const asAnna = admit({ ...clara, id: "anna" });
  const asModerator = admit({ id: "moderator", seat: "fourth" });

  for (const posing of [asAnna, asModerator]) {
    posing.signal("ben", "posing");
    posing.signal("moderator", "posing");
  }
  annasPage.signal("ben", "real");
  annasPage.signal("moderator", "real");
  bensPage.signal("anna", "answer");

  expect(bensPage.heard()).toEqual([{ type: "signal", from: "anna", signal: "real" }]);
  expect(heardByModerator).toEqual([{ from: "anna", signal: "real" }]);
  expect(annasPage.heard()).toEqual([{ type: "signal", from: "ben", signal: "answer" }]);
  expect(asAnna.heard()).toEqual([]);
});
