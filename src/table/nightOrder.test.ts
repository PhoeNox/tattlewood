// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { tonightsOrder } from "./nightOrder";

/** Clara holds the Lantern Thief but believes she reads the tides. */
function dealtGame(): Game {
  const seats = [
    { id: "s1", playerName: "Anna", trueRole: "tide-reader", team: "islanders" },
    { id: "s2", playerName: "Ben", trueRole: "false-pilot", team: "wreckers" },
    {
      id: "s3",
      playerName: "Clara",
      trueRole: "lantern-thief",
      team: "wreckers",
      believedRole: "tide-reader",
      believedTeam: "islanders",
    },
    { id: "s4", playerName: "Dora", trueRole: "net-mender", team: "islanders" },
  ];
  const chosen = applyModeratorAction(
      emptyGame, { type: "chooseGame", ...islandPair() }, Math.random);
  return { ...chosen, seats };
}

function firstNight(): Game {
  return act(dealtGame(), { type: "showRoles" });
}

function act(game: Game, ...actions: ModeratorAction[]): Game {
  return actions.reduce(
    (current, action) => applyModeratorAction(current, action, Math.random), game,
  );
}

function tick(entry: number, ticked = true): ModeratorAction {
  return { type: "tickNightEntry", entry, ticked };
}

test("on the first night each entry lists the Seats that believe its Role or Team", () => {
  const order = tonightsOrder(firstNight());

  expect(order.map(({ entry, seats, ticked }) => ({ wakes: entry.wakes, seats, ticked }))).toEqual([
    { wakes: { team: "wreckers" }, seats: ["s2"], ticked: false },
    { wakes: { role: "tide-reader" }, seats: ["s1", "s3"], ticked: false },
    { wakes: undefined, seats: [], ticked: false },
  ]);
  expect(order[1].entry.hint).toEqual({
    de: "Nenne eine Rolle, die im Spiel ist.",
    en: "Name one Role that is in play.",
  });
});

test("an entry for a Role Type lists the Seats that believe a Role of it", () => {
  const { rulebook, roleSet } = islandPair();
  const firstNightEntries = [{ wakes: { roleType: "resident" }, hint: "Wake." }];
  const adapted = { ...roleSet, firstNight: firstNightEntries };
  const chosen = act(emptyGame, { type: "chooseGame", rulebook, roleSet: adapted });
  const game = act({ ...chosen, seats: dealtGame().seats }, { type: "showRoles" });

  expect(tonightsOrder(game).map((step) => step.seats)).toEqual([["s1", "s3", "s4"]]);
});

test("later nights follow their own Night Order", () => {
  const secondNight = act(firstNight(), { type: "nextPhase" }, { type: "nextPhase" });

  const order = tonightsOrder(secondNight);

  expect(order.map(({ entry, seats }) => ({ wakes: entry.wakes, seats }))).toEqual([
    { wakes: { role: "false-pilot" }, seats: ["s2"] },
    { wakes: { role: "net-mender" }, seats: ["s4"] },
    { wakes: { role: "lantern-thief" }, seats: [] },
  ]);
});

test("entries are ticked and unticked in any order, and a new night starts with none ticked", () => {
  const ticked = act(firstNight(), tick(2), tick(0), tick(2, false), tick(0));
  expect(tonightsOrder(ticked).map((step) => step.ticked)).toEqual([true, false, false]);

  const secondNight = act(ticked, { type: "nextPhase" }, { type: "nextPhase" });

  expect(tonightsOrder(secondNight).map((step) => step.ticked)).toEqual([false, false, false]);
});

test("by day there is no Night Order", () => {
  const day = act(firstNight(), { type: "nextPhase" });

  expect(tonightsOrder(day)).toEqual([]);
});

test("before the Roles are shown there is no Night Order, not even with Believed Roles prepared", () => {
  const seats = dealtGame().seats.map((seat) => ({ ...seat, believedRole: seat.trueRole }));

  expect(tonightsOrder({ ...dealtGame(), seats })).toEqual([]);
});
