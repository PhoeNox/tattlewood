// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import type { IdentityField } from "./identity";
import { applyModeratorAction } from "./moderatorAction";
import { viewFor } from "./playerView";

function dealtGame(): Game {
  const seats = [
    { id: "s1", playerName: "Anna", trueRole: "muddled-cooper", team: "islanders" },
    { id: "s2", playerName: "Ben", trueRole: "false-pilot", team: "wreckers" },
    { id: "s3", playerName: "Clara", trueRole: "lantern-thief", team: "wreckers" },
  ];
  return { ...emptyGame, ...islandPair(), seats };
}

function change(game: Game, seat: string, field: IdentityField, value: string | undefined) {
  return applyModeratorAction(game, { type: "changeIdentity", seat, field, value }, Math.random);
}

function show(game: Game) {
  return applyModeratorAction(game, { type: "showRoles" }, Math.random);
}

function identityFor(game: Game, seat: string) {
  const { believedRole, believedTeam } = viewFor(game, seat, 0);
  return { believedRole, believedTeam };
}

test("nobody sees a Role or Team until the Moderator shows the Roles", () => {
  const game = change(dealtGame(), "s1", "believedRole", "tide-reader");

  expect(identityFor(game, "s1")).toEqual({});
  expect(identityFor(game, "s2")).toEqual({});
});

test("showing fills an empty Believed Role from the true one and an empty Team to match the Role", () => {
  const prepared = change(dealtGame(), "s3", "believedTeam", "islanders");

  const shown = show(prepared);

  expect(identityFor(shown, "s2"))
    .toEqual({ believedRole: "false-pilot", believedTeam: "wreckers" });
  expect(identityFor(shown, "s3")).toEqual({
    believedRole: "lantern-thief",
    believedTeam: "islanders",
  });
});

test("a Seat that got no Role learns as well that the Roles are shown", () => {
  const game = change(dealtGame(), "s3", "trueRole", undefined);
  const roleless = change(game, "s3", "team", undefined);
  expect(viewFor(roleless, "s3", 0).rolesShown).toBe(false);

  const shown = show(roleless);

  expect(viewFor(shown, "s3", 0)).toMatchObject({ rolesShown: true });
  expect(identityFor(shown, "s3")).toEqual({});
});

test("a Team changed before the Roles are shown stays secret", () => {
  const changed = change(dealtGame(), "s1", "team", "wreckers");

  const shown = show(changed);

  expect(identityFor(shown, "s1").believedTeam).toBe("islanders");
});

test("a prepared Believed Role brings the Team of its Role Type, not the true Team", () => {
  const prepared = change(dealtGame(), "s2", "believedRole", "net-mender");

  const shown = show(prepared);

  expect(identityFor(shown, "s2"))
    .toEqual({ believedRole: "net-mender", believedTeam: "islanders" });
});

test("a later change of a true value stays secret until the believed value changes", () => {
  const shown = show(dealtGame());

  const changedTruth =
    change(change(shown, "s2", "trueRole", "goat-keeper"), "s2", "team", "islanders");
  expect(identityFor(changedTruth, "s2")).toEqual({
    believedRole: "false-pilot",
    believedTeam: "wreckers",
  });
  expect(changedTruth.seats[1]).toMatchObject({ trueRole: "goat-keeper", team: "islanders" });

  const told = change(changedTruth, "s2", "believedRole", "goat-keeper");
  expect(identityFor(told, "s2"))
    .toEqual({ believedRole: "goat-keeper", believedTeam: "wreckers" });
});

test("changing a Role never changes a Team, nor the reverse", () => {
  const game = dealtGame();

  const roleChanged = change(game, "s2", "trueRole", "tide-reader");
  const teamChanged = change(game, "s2", "team", "islanders");

  expect(roleChanged.seats[1]).toMatchObject({ trueRole: "tide-reader", team: "wreckers" });
  expect(teamChanged.seats[1]).toMatchObject({ trueRole: "false-pilot", team: "islanders" });
});

test("a Player sees every Role of the Role Set without hints, Markers or Night Order", () => {
  const { roleSet } = viewFor(dealtGame(), "s1", 0);

  expect(roleSet?.name).toEqual({ de: "Nebel über der Insel", en: "Fog over the Island" });
  expect(roleSet?.roles).toHaveLength(8);
  expect(roleSet?.roles[5]).toEqual({
    id: "muddled-cooper",
    name: { de: "Verwirrter Küfer", en: "Muddled Cooper" },
    roleType: "oddity",
    ability: {
      de: "Du hältst dich für eine andere Rolle, und deine Fähigkeit wirkt nicht.",
      en: "You believe you hold another Role, and your Ability has no effect.",
    },
  });
  expect(roleSet?.roleTypes[2]).toEqual({
    id: "accomplice",
    name: { de: "Komplize", en: "Accomplice" },
    defaultTeam: "wreckers",
  });
  expect(roleSet?.teams[1])
    .toEqual({ id: "wreckers", name: { de: "Strandräuber", en: "Wreckers" } });
  expect(Object.keys(roleSet ?? {}).sort()).toEqual(["name", "roleTypes", "roles", "teams"]);
});

test("before a game is chosen a Player sees no Role Set", () => {
  const game: Game = { ...emptyGame, seats: dealtGame().seats };

  expect(viewFor(game, "s1", 0).roleSet).toBeUndefined();
});
