// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync, mount, unmount } from "svelte";
import { inMemoryRoom } from "../../src/connection/inMemoryRoom.fixtures";
import { islandPair, votingAllAtOnce } from "../../src/content/testing/islandContent";
import type { Rulebook } from "../../src/content/rulebook";
import { writable } from "../../src/session/readable";
import { emptyGameStorage, playerOf, sharedMedia } from "../../src/session/sessions.fixtures";
import { emptyGame, emptySeat, type Game, type Seat } from "../../src/table/game";
import type { ModeratorAction } from "../../src/table/moderatorAction";
import { applying } from "../../src/table/moderatorAction.fixtures";
import { theModerator } from "../../src/table/person";
import { applyPlayerAction } from "../../src/table/playerAction";
import { viewFor } from "../../src/table/playerView";
import { noNotes, type PrivateNotes } from "../../src/table/privateNotes";
import { goTime } from "../../src/table/timetable";
import { viewAt, type SeenView } from "../../src/table/viewAt";
import JoinedScreen from "../../src/ui/join/JoinedScreen.svelte";
import ModeratorScreen from "../../src/ui/moderator/ModeratorScreen.svelte";
import { meshOf, playerSession, type MeshState } from "./playerSession";

/** Whose page it is and when, during a vote unless it says something else. */
export type Viewer = keyof typeof pages;

interface PlayerPage {
  /** Who has the first Seat, and otherwise it is the last one. */
  readonly isNominator?: boolean;
  readonly areAllInTalk?: boolean;
  readonly hasNotes?: boolean;
}

const pace = 1000;

const island = islandPair();

const names = ["Hannelore-Friederike", "Maximilian-Alexander", "Wilhelmina Charlotte", "Mo"];
const roles = [
  "tide-reader", "net-mender", "goat-keeper", "muddled-cooper", "false-pilot", "lantern-thief",
];

/** A Guess and two short notes for every Seat, and a Bluff of a long name. */
function fullNotes({ seats, ownSeat }: SeenView): PrivateNotes {
  const guesses = seats.map(({ id }, index) => [id, roles[index % roles.length]] as const);
  const bluffs = { [ownSeat]: "muddled-cooper" };
  const short = [
    { id: 1, text: "Behauptet viel" },
    { id: 2, text: "Widerspricht Maximilian seit dem ersten Tag" },
  ];
  const shortNotes = seats.map(({ id }) => [id, short] as const);
  const notes = Object.fromEntries(shortNotes);
  return { guesses: Object.fromEntries(guesses), notes, bluffs };
}

/** As much on every Seat as there is room for, in all the ways it can be. */
function fullSeat(seat: Seat, index: number): Seat {
  const text = (words: string) => ({ de: words, en: words });
  const markers = [text("Fehlgeleitet"), text("Zweifelt laut an Maximilian")];
  const inOrder = index % 4 < 2 ? markers : markers.toReversed();
  return {
    ...seat,
    trueRole: roles[index % roles.length],
    team: index % 2 === 0 ? "islanders" : "wreckers",
    believedRole: "tide-reader",
    life: (["dead", "alive", "pendingDeath"] as const)[index % 3],
    markers: inOrder.map((marker, place) => ({ id: place + 1, text: marker })),
  };
}

/** Dealt or not, with nothing shown yet. */
function preparedGame(seatCount: number, isDealt: boolean): Game {
  const game = firstNight(seatCount);
  const seats = game.seats.map(({ id, playerName }) => emptySeat(id, playerName));
  const undealt = { ...game, seats, rolesShown: false };
  return isDealt ? applying(undealt, [{ type: "dealRoles", roles }]) : undealt;
}

function firstNight(seatCount: number): Game {
  return startedGame(seatCount, island.rulebook);
}

/** In its first night. */
function startedGame(seatCount: number, rulebook: Rulebook): Game {
  const seats = Array.from({ length: seatCount }, (_, index) =>
    emptySeat(`s${index + 1}`, names[index % names.length]));
  const { roleSet } = island;
  const game = applying({ ...emptyGame, seats }, [
    { type: "chooseGame", rulebook, roleSet },
    { type: "showRoles" },
  ]);
  return { ...game, seats: game.seats.map(fullSeat) };
}

/** By day, after two votes that ended in a tie, unless there is only one Seat. */
function dayGame(seatCount: number, isInTurn: boolean): Game {
  const { rulebook } = island;
  const game = startedGame(seatCount, isInTurn ? rulebook : votingAllAtOnce(rulebook));
  const [first, last] = [game.seats[0].id, game.seats[seatCount - 1].id];
  const nominees = game.seats.slice(0, 2).map(({ id }) => id);
  const votes = nominees.flatMap((nominee, nomination): ModeratorAction[] => [
    { type: "nominate", nominator: first, nominee },
    { type: "startVote", pace, start: 0 },
    { type: "changeVote", nomination, seat: last, raised: true, weight: 11 },
    { type: "closeVote" },
  ]);
  return applying(game, [{ type: "nextPhase" }, ...votes]);
}

/** Of the two with the longest names, who are neighbours unless one sits across the table. */
function nominatedGame(seatCount: number, isInTurn: boolean, isAcross = false): Game {
  const game = dayGame(seatCount, isInTurn);
  const further = isAcross ? Math.floor(seatCount / 2 / names.length) * names.length : 0;
  const nominator = game.seats[0].id;
  const nominee = game.seats[Math.min(further + 1, seatCount - 1)].id;
  return applying(game, [{ type: "nominate", nominator, nominee }]);
}

/** A vote runs in which every hand is raised. */
function votingGame(seatCount: number, isInTurn: boolean, isAcross = false): Game {
  const game = nominatedGame(seatCount, isInTurn, isAcross);
  const { seats } = game;
  const voting = applying(game, [{ type: "startVote", pace, start: 0 }]);
  return seats.reduce((game, { id }) => applyPlayerAction(
    game, id, { type: "raiseHand", raised: true, attempt: voting.voteAttempt }, 0,
  ), voting);
}

function won(game: Game): Game {
  return applying(game, [{ type: "chooseWinner", team: "wreckers" }]);
}

function mountModerator(game: Game, waiting: readonly string[] = []) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
  const inMemory = inMemoryRoom();
  const room = inMemory.host();
  waiting.forEach((name) => {
    const joined = inMemory.join();
    playerOf(joined, name);
  });
  const media = sharedMedia.adaptersOf("Moderator");
  const props = { room, storage, media, onleave: () => {} };
  return mount(ModeratorScreen, { target: document.body, props });
}

/** Where the Moderator has clicked these buttons, one after the other. */
function mountClicking(game: Game, buttons: readonly string[]) {
  const screen = mountModerator(game);
  flushSync();
  // past the pause in which a step that is offered anew takes no click
  const now = Date.now();
  buttons.forEach((text, index) => {
    Date.now = () => now + (index + 1) * 1000;
    clickButton(text);
    flushSync();
  });
  return screen;
}

function clickButton(text: string) {
  const button = [...document.querySelectorAll<HTMLElement>("main button")]
    .find((other) => other.textContent.includes(text));
  button!.click();
}

function withoutMarkers(game: Game): Game {
  return { ...game, seats: game.seats.map((seat) => ({ ...seat, markers: [] })) };
}

/** The Pointer has reached the Seat of the given place in the vote. */
function mountSeated(game: Game, pointerPlace: number, page: PlayerPage) {
  const { id: ownSeat } = page.isNominator ? game.seats[0] : game.seats.at(-1)!;
  const timetable = { start: 0, pace, order: [] };
  const now = goTime(timetable) + (pointerPlace + 1) * pace;
  const received = viewFor(game, ownSeat, now);
  const view = viewAt(received, now);
  return mountPlayer(view, { microphoneOn: false }, page);
}

/** Every picture has a message or a symbol instead of a Camera. */
function mountPlayerByNight(game: Game) {
  const received = viewFor(game, game.seats.at(-1)!.id, 0);
  const view = viewAt(received, 0);
  return mountPlayer(view, { microphoneOn: false, camerasHidden: true, connection: "failed" });
}

function mountPlayer(
  view: SeenView, state: MeshState, { areAllInTalk = false, hasNotes = true }: PlayerPage = {},
) {
  const people = [theModerator, ...view.seats.map(({ id }) => id)];
  const mesh = meshOf(people, view.ownSeat, state);
  const talks = writable({
    running: areAllInTalk ? [{ id: "talk", people }] : [],
    connected: people, mayAsk: true, askedBy: [], asked: [], declinedBy: [],
  });
  const notes = hasNotes ? fullNotes(view) : noNotes;
  const session = playerSession(view, notes, talks, mesh);
  return mount(JoinedScreen, { target: document.body, props: { session } });
}

/** Which game a page shows, and how it has come to what it shows of that. */
interface Page {
  readonly gameOf: (seatCount: number) => Game;
  readonly open: (game: Game, pointerPlace: number) => ReturnType<typeof mount>;
}

const asModerator = (game: Game) => mountModerator(game);
const whilePlayersWait = (game: Game) => mountModerator(game, names);
const clicking = (...buttons: string[]) => (game: Game) => mountClicking(game, buttons);
const asPlayer = (page: PlayerPage = {}) => (game: Game, pointerPlace: number) =>
  mountSeated(game, pointerPlace, page);

const nominating = clicking(names[0], "Nominiert …");
const endingThePointer = clicking("Abstimmung starten", "Zeiger vorzeitig beenden");

const pages = {
  "moderator": { gameOf: (seatCount) => votingGame(seatCount, false), open: asModerator },
  "moderator without Markers": {
    gameOf: (seatCount) => {
      const game = votingGame(seatCount, false);
      return withoutMarkers(game);
    },
    open: asModerator,
  },
  "moderator by night": { gameOf: firstNight, open: asModerator },
  "moderator by day": {
    gameOf: (seatCount) => {
      const game = firstNight(seatCount);
      return applying(game, [{ type: "nextPhase" }]);
    },
    open: asModerator,
  },
  "moderator entering a nomination": {
    gameOf: (seatCount) => dayGame(seatCount, true), open: nominating,
  },
  "moderator before the vote": {
    gameOf: (seatCount) => nominatedGame(seatCount, true), open: asModerator,
  },
  "moderator while the pointer runs": {
    gameOf: (seatCount) => nominatedGame(seatCount, true), open: clicking("Abstimmung starten"),
  },
  "moderator after ending the pointer": {
    gameOf: (seatCount) => nominatedGame(seatCount, true), open: endingThePointer,
  },
  "moderator after the vote": {
    gameOf: (seatCount) => dayGame(seatCount, true), open: asModerator,
  },
  "moderator before dealing": {
    gameOf: (seatCount) => preparedGame(seatCount, false), open: asModerator,
  },
  "moderator before showing the Roles": {
    gameOf: (seatCount) => preparedGame(seatCount, true), open: asModerator,
  },
  "moderator with Players waiting before a game": {
    gameOf: (seatCount) => {
      const { seats } = preparedGame(seatCount, false);
      return { ...emptyGame, seats };
    },
    open: whilePlayersWait,
  },
  "moderator with Players waiting before dealing": {
    gameOf: (seatCount) => preparedGame(seatCount, false), open: whilePlayersWait,
  },
  "moderator with Players waiting before showing the Roles": {
    gameOf: (seatCount) => preparedGame(seatCount, true), open: whilePlayersWait,
  },
  "moderator during the vote with a winner": {
    gameOf: (seatCount) => {
      const game = votingGame(seatCount, false);
      return won(game);
    },
    open: asModerator,
  },
  "moderator after ending the pointer with a winner": {
    gameOf: (seatCount) => {
      const game = nominatedGame(seatCount, true);
      return won(game);
    },
    open: endingThePointer,
  },
  "moderator entering a nomination with a winner": {
    gameOf: (seatCount) => {
      const game = dayGame(seatCount, true);
      return won(game);
    },
    open: nominating,
  },
  "player": { gameOf: (seatCount) => votingGame(seatCount, true), open: asPlayer() },
  "player without notes": {
    gameOf: (seatCount) => votingGame(seatCount, true), open: asPlayer({ hasNotes: false }),
  },
  "player who nominated across the table": {
    gameOf: (seatCount) => votingGame(seatCount, true, true), open: asPlayer({ isNominator: true }),
  },
  "player who nominated and is in a Private Talk": {
    gameOf: (seatCount) => votingGame(seatCount, true),
    open: asPlayer({ isNominator: true, areAllInTalk: true }),
  },
  "player after the vote": { gameOf: (seatCount) => dayGame(seatCount, true), open: asPlayer() },
  "player by night": { gameOf: firstNight, open: mountPlayerByNight },
} satisfies Record<string, Page>;

/** Shows the table and returns what takes it away again. */
export function showTable(
  viewer: Viewer, seatCount: number, drawer: "left" | "right" | undefined, pointerPlace: number,
): () => Promise<void> {
  const { gameOf, open }: Page = pages[viewer];
  const game = gameOf(seatCount);
  const screen = open(game, pointerPlace);
  flushSync();
  if (drawer !== undefined) {
    // without a game there is none at the right
    document.querySelector<HTMLElement>(`aside.${drawer} .tabs button`)?.click();
    flushSync();
  }
  return () => unmount(screen);
}
