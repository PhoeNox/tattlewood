// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import {
  furtherMarkers, markersOf, offeredMarkers, type Marker, type SeatMarkers,
} from "./markers";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";

function dealtGame(): Game {
  const seats = [
    { id: "s1", playerName: "Anna", trueRole: "net-mender" },
    { id: "s2", playerName: "Ben", trueRole: "lantern-thief" },
    { id: "s3", playerName: "Clara", trueRole: "net-mender" },
    { id: "s4", playerName: "Dora", trueRole: "pebble-painter" },
  ];
  return { ...emptyGame, ...islandPair(), seats, rolesShown: true };
}

function textsOf(seat: SeatMarkers): Marker[] {
  return markersOf(seat).map(({ text }) => text);
}

function act(game: Game, ...actions: ModeratorAction[]): Game {
  return actions.reduce(
    (before, action) => applyModeratorAction(before, action, Math.random), game,
  );
}

test("the Moderator places Markers on a Seat and removes any one of them", () => {
  const sheltered = { de: "Geborgen", en: "Sheltered" };

  const placed = act(
    dealtGame(),
    { type: "placeMarker", seat: "s2", marker: sheltered },
    { type: "placeMarker", seat: "s2", marker: "Asked twice" },
    { type: "placeMarker", seat: "s2", marker: "Owes a favour" },
  );
  const asked = markersOf(placed.seats[1])[1];
  const removed = act(placed, { type: "removeMarker", seat: "s2", marker: asked.id });

  expect(textsOf(placed.seats[1])).toEqual([sheltered, "Asked twice", "Owes a favour"]);
  expect(textsOf(removed.seats[1])).toEqual([sheltered, "Owes a favour"]);
  expect(removed.seats.filter((seat) => seat.id !== "s2").map(textsOf)).toEqual([[], [], []]);
});

test("removing a Marker again removes no other one", () => {
  const placed = act(
    dealtGame(),
    { type: "placeMarker", seat: "s2", marker: "Asked twice" },
    { type: "placeMarker", seat: "s2", marker: "Asked twice" },
    { type: "placeMarker", seat: "s2", marker: "Owes a favour" },
  );
  const first = markersOf(placed.seats[1])[0];

  const removed = act(
    placed,
    { type: "removeMarker", seat: "s2", marker: first.id },
    { type: "removeMarker", seat: "s2", marker: first.id },
  );

  expect(textsOf(removed.seats[1])).toEqual(["Asked twice", "Owes a favour"]);
});

test("dealing anew or choosing another game clears the Markers of the earlier Roles", () => {
  const marked = act(dealtGame(), { type: "placeMarker", seat: "s2", marker: "Asked twice" });

  const dealt = act(marked, { type: "dealRoles", roles: ["tide-reader"] });
  const chosen = act(marked, { type: "chooseGame", ...islandPair() });

  expect(dealt.seats.map(textsOf)).toEqual([[], [], [], []]);
  expect(chosen.seats.map(textsOf)).toEqual([[], [], [], []]);
});

test("the Markers of each Role in play are offered once, in the order of the Role Set", () => {
  expect(offeredMarkers(dealtGame())).toEqual([
    { de: "Geborgen", en: "Sheltered" },
    { de: "Im Dunkeln", en: "In the dark" },
  ]);
});

test("a Marker that two Roles in play share is offered once", () => {
  const game = dealtGame();
  const roles = game.roleSet!.roles.map((role) =>
    role.id === "lantern-thief"
      ? { ...role, markers: [{ de: "Geborgen", en: "Sheltered" }] }
      : role,
  );

  expect(offeredMarkers({ ...game, roleSet: { ...game.roleSet!, roles } })).toEqual([
    { de: "Geborgen", en: "Sheltered" },
  ]);
});

test("without a Role in play no Marker is offered", () => {
  const { seats } = dealtGame();

  expect(offeredMarkers({ ...emptyGame, seats })).toEqual([]);
  expect(offeredMarkers({ ...emptyGame, ...islandPair() })).toEqual([]);
});

test("the Markers of the Roles not in play follow, unless a Role in play has the same", () => {
  const game = dealtGame();
  const roles = game.roleSet!.roles.map((role) =>
    role.id === "tide-reader" ? { ...role, markers: [{ de: "Geborgen", en: "Sheltered" }] } : role,
  );

  expect(furtherMarkers({ ...game, roleSet: { ...game.roleSet!, roles } })).toEqual([
    { de: "Geschwiegen", en: "Silence used" },
    { de: "Verwirrt", en: "Muddled" },
    { de: "Fehlgeleitet", en: "Misguided" },
  ]);
});
