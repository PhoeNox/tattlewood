// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync, mount, unmount } from "svelte";
import { inMemoryRoom } from "../../src/connection/inMemoryRoom.fixtures";
import { islandPair, votingAllAtOnce } from "../../src/content/testing/islandContent";
import type { Rulebook } from "../../src/content/rulebook";
import { writable } from "../../src/session/readable";
import { emptyGameStorage, sharedMedia } from "../../src/session/sessions.fixtures";
import { emptyGame, emptySeat, type Game, type Seat } from "../../src/table/game";
import { applyModeratorAction, type ModeratorAction } from "../../src/table/moderatorAction";
import { theModerator } from "../../src/table/person";
import { applyPlayerAction } from "../../src/table/playerAction";
import { viewFor } from "../../src/table/playerView";
import type { PrivateNotes } from "../../src/table/privateNotes";
import { goTime } from "../../src/table/timetable";
import { viewAt, type SeenView } from "../../src/table/viewAt";
import JoinedScreen from "../../src/ui/join/JoinedScreen.svelte";
import ModeratorScreen from "../../src/ui/moderator/ModeratorScreen.svelte";
import { meshOf, playerSession, type MeshState } from "./playerSession";

/** Whose page it is, during a vote unless it is night. */
export type Viewer = "moderator" | "player" | "player by night";

const pace = 1000;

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
  const notes = Object.fromEntries(seats.map(({ id }) => [id, short]));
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

/** In its first night. */
function startedGame(seatCount: number, rulebook: Rulebook): Game {
  const seats = Array.from({ length: seatCount }, (_, index) =>
    emptySeat(`s${index + 1}`, names[index % names.length]));
  const { roleSet } = islandPair();
  const game = applying({ ...emptyGame, seats }, [
    { type: "chooseGame", rulebook, roleSet },
    { type: "showRoles" },
  ]);
  return { ...game, seats: game.seats.map(fullSeat) };
}

/** A vote runs in which every hand is raised. */
function votingGame(seatCount: number, isInTurn: boolean): Game {
  const { rulebook } = islandPair();
  const game = startedGame(seatCount, isInTurn ? rulebook : votingAllAtOnce(rulebook));
  const { seats } = game;
  const voting = applying(game, [
    { type: "nextPhase" },
    { type: "nominate", nominator: seats[0].id, nominee: seats[seatCount - 1].id },
    { type: "startVote", pace, start: 0 },
  ]);
  return seats.reduce((game, { id }) => applyPlayerAction(
    game, id, { type: "raiseHand", raised: true, attempt: voting.voteAttempt }, 0,
  ), voting);
}

function applying(start: Game, actions: readonly ModeratorAction[]): Game {
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), start,
  );
}

function mountModerator(seatCount: number) {
  const storage = emptyGameStorage();
  const game = votingGame(seatCount, false);
  storage.keepGame(game);
  const room = inMemoryRoom().host();
  const media = sharedMedia.adaptersOf("Moderator");
  const props = { room, storage, media, onleave: () => {} };
  return mount(ModeratorScreen, { target: document.body, props });
}

/** The Pointer has reached the Seat of the given place in the vote. */
function mountVoter(seatCount: number, pointerPlace: number) {
  const game = votingGame(seatCount, true);
  const { id: ownSeat } = game.seats[seatCount - 1];
  const now = goTime({ start: 0, pace, order: [] }) + (pointerPlace + 1) * pace;
  const received = viewFor(game, ownSeat, now);
  const view = viewAt(received, now);
  return mountPlayer(view, { microphoneOn: false });
}

/** Every picture has a message or a symbol instead of a Camera. */
function mountPlayerByNight(seatCount: number) {
  const { rulebook } = islandPair();
  const game = startedGame(seatCount, rulebook);
  const received = viewFor(game, game.seats[seatCount - 1].id, 0);
  const view = viewAt(received, 0);
  return mountPlayer(view, { microphoneOn: false, camerasHidden: true, connection: "failed" });
}

function mountPlayer(view: SeenView, state: MeshState) {
  const people = [theModerator, ...view.seats.map(({ id }) => id)];
  const mesh = meshOf(people, view.ownSeat, state);
  const talks = writable({
    running: [], connected: people, mayAsk: true, askedBy: [], asked: [], declinedBy: [],
  });
  const notes = fullNotes(view);
  const session = playerSession(view, notes, talks, mesh);
  return mount(JoinedScreen, { target: document.body, props: { session } });
}

/** Shows the table and returns what takes it away again. */
export function showTable(
  viewer: Viewer, seatCount: number, drawer: "left" | "right" | undefined, pointerPlace: number,
): () => Promise<void> {
  const screen = {
    "moderator": () => mountModerator(seatCount),
    "player": () => mountVoter(seatCount, pointerPlace),
    "player by night": () => mountPlayerByNight(seatCount),
  }[viewer]();
  flushSync();
  if (drawer !== undefined) {
    document.querySelector<HTMLElement>(`aside.${drawer} .tabs button`)!.click();
    flushSync();
  }
  return () => unmount(screen);
}
