// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import islandRoleSet from "../../content/testing/islandRoleSet.yaml?raw";
import islandRulebook from "../../content/testing/islandRulebook.yaml?raw";
import type { PlayerSession } from "../../session/playerSession";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { emptyGame } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
import { renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("tattlewood.rulebook.island-rules", islandRulebook);
  localStorage.setItem("tattlewood.roleSet.fog-over-the-island", islandRoleSet);
  currentLanguage.choose("en");
});

const names = ["Anna", "Ben", "Clara"];

async function runningGame() {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const players = names.map((name) => playerOf(room.join(), name));
  for (const name of names) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
  }
  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("radio", { name: "Fog over the Island" }));
  await user.click(screen.getByRole("button", { name: "Play this game" }));
  const setup = within(screen.getByRole("region", { name: "Roles" }));
  for (const role of ["Tide Reader", "Net Mender", "Lantern Thief"]) {
    await user.click(setup.getByRole("button", { name: `One more ${role}` }));
  }
  await takeStep("Deal the Roles");
  await takeStep("Show the Roles");
  await openTableMenu();
  return { user, players };
}

function gameEnd() {
  return within(screen.getByRole("region", { name: "End of the game" }));
}

function viewsOf(players: PlayerSession[]) {
  return players.map((player) => get(player.view));
}

test("the Moderator enters and changes the winner, then shows all Roles", async () => {
  const { user, players } = await runningGame();

  await user.selectOptions(gameEnd().getByLabelText("Winning Team"), "Wreckers");
  await user.selectOptions(gameEnd().getByLabelText("Winning Team"), "Islanders");

  expect(screen.getByText("Team Islanders wins")).toBeVisible();
  await vi.waitFor(() => {
    expect(viewsOf(players).map((view) => view?.winner)).toEqual(["islanders", "islanders", "islanders"]);
  });
  expect(viewsOf(players)[0]?.revealedRoles).toBeUndefined();

  await user.click(gameEnd().getByRole("button", { name: "Show all Roles" }));

  await vi.waitFor(() => expect(viewsOf(players)[0]?.revealedRoles).toHaveLength(3));
  expect(gameEnd().queryByRole("button", { name: "Show all Roles" })).toBeNull();
});

test("the Moderator keeps seeing the winner after dealing the Roles again", () => {
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "chooseWinner", team: "islanders" },
    { type: "dealRoles", roles: [] },
  ];
  const dealtAgain = actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), emptyGame,
  );
  const storage = emptyGameStorage();
  storage.keepGame(dealtAgain);

  renderModerator(inMemoryRoom().host(), storage);

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
});

test("a new game clears everything but the Seats once the Moderator confirms it", async () => {
  const { user, players } = await runningGame();
  await user.selectOptions(gameEnd().getByLabelText("Winning Team"), "Wreckers");

  await user.click(gameEnd().getByRole("button", { name: "New game" }));
  await user.click(gameEnd().getByRole("button", { name: "Keep this game" }));
  expect(screen.getByText("Team Wreckers wins")).toBeVisible();

  await user.click(gameEnd().getByRole("button", { name: "New game" }));
  expect(gameEnd().getByRole("button", { name: "Keep this game" })).toHaveFocus();
  const clear = gameEnd().getByRole("button", { name: "Clear and start anew" });
  // yellow is what is due, which giving a game up never is
  expect(clear).not.toHaveClass("due");
  await user.click(clear);

  expect(screen.queryByText("Team Wreckers wins")).toBeNull();
  expect(screen.queryByRole("region", { name: "End of the game" })).toBeNull();
  expect(screen.getByRole("button", { name: "Choose a game" })).toBeVisible();
  const seats = [...screen.getByRole("list", { name: "Seats" }).children];
  expect(seats.map((seat) => seat.querySelector(".name")?.textContent)).toEqual(names);
  expect(seats.map((seat) => seat.querySelector(".role"))).toEqual([null, null, null]);
  await vi.waitFor(() => expect(viewsOf(players).map((view) => view?.gameNumber)).toEqual([3, 3, 3]));
  expect(Object.keys(viewsOf(players)[0] ?? {}).sort())
    .toEqual(["chatSettings", "gameNumber", "ownSeat", "rolesShown", "seatingNumber", "seats"]);
});
