// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function islandGame(rolesShown: boolean): Game {
  const seats = [
    {
      id: "s1",
      playerName: "Anna",
      trueRole: "muddled-cooper",
      team: "islanders",
      believedRole: "tide-reader",
      believedTeam: "wreckers",
    },
    { id: "s2", playerName: "Ben", trueRole: "lantern-thief", team: "wreckers" },
  ];
  return { ...emptyGame, ...islandPair(), seats, rolesShown };
}

function seatOf(playerName: string): HTMLElement {
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  return seats.find((seat) => within(seat).queryByText(playerName) !== null)!;
}

test("a Player sees their Believed Role with its Ability and their Believed Team", async () => {
  const view = viewFor(islandGame(true), "s1", 0);

  renderPlayer({ view });
  await openDrawer("Seat");

  const ownRole = within(screen.getByRole("region", { name: "Your Role" }));
  expect(ownRole.getByRole("heading", { name: "Tide Reader" })).toBeVisible();
  expect(ownRole.getByText("Team Wreckers, Resident")).toBeVisible();
  expect(ownRole.getByText("On the first night you learn one Role that is in play.")).toBeVisible();
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  expect(seats.getByText("Tide Reader")).toBeVisible();
  expect(seats.queryByText(/Muddled Cooper|Lantern Thief/)).toBeNull();
  const teams = seats.getAllByRole("img", { name: /Wreckers|Islanders/ });
  expect(teams.map((team) => team.title)).toEqual(["Wreckers"]);
});

test("a Player whose Seat got no Role is told so once the Roles are shown", async () => {
  const view = viewFor({ ...islandGame(true), seats: [{ id: "s1", playerName: "Anna" }] }, "s1", 0);

  renderPlayer({ view });
  await openDrawer("Seat");

  const ownRole = within(screen.getByRole("region", { name: "Your Role" }));
  expect(ownRole.getByRole("heading", { name: "No Role" })).toBeVisible();
  expect(screen.queryByText("The game begins soon")).toBeNull();
});

test("at the end a Player sees the winner and, once shown, every Role and Team", async () => {
  const ended: Game = { ...islandGame(true), winner: "wreckers" };

  const { rerender } = renderPlayer({ view: viewFor(ended, "s2", 0) });

  expect(screen.getByText("Team Wreckers wins")).toBeVisible();
  expect(within(seatOf("Anna")).queryByText(/Muddled Cooper|Tide Reader|Islanders/)).toBeNull();

  await rerender({ view: viewFor({ ...ended, everythingRevealed: true }, "s2", 0) });

  const anna = within(seatOf("Anna"));
  expect(anna.getByText("Muddled Cooper")).toBeVisible();
  expect(anna.getByText("believes Tide Reader")).toBeVisible();
  expect(anna.getByText("Islanders")).toBeVisible();
  const ben = within(seatOf("Ben"));
  expect(ben.getByText("Lantern Thief")).toBeVisible();
  expect(ben.queryByText(/believes/)).toBeNull();
  expect(ben.getByText("Wreckers")).toBeVisible();
});

test("a Player looks up every Role of the Role Set by Role Type", async () => {
  const view = viewFor(islandGame(false), "s1", 0);

  renderPlayer({ view });
  await openDrawer("Seat");
  expect(screen.queryByRole("region", { name: "Your Role" })).toBeNull();
  await openDrawer("Roles");

  const allRoles = within(screen.getByRole("region", { name: "All Roles" }));
  const roleTypes = allRoles.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(roleTypes).toEqual([
    "Resident Islanders",
    "Oddity Islanders",
    "Accomplice Wreckers",
    "Ringleader Wreckers",
  ]);
  expect(allRoles.getAllByRole("listitem")).toHaveLength(8);
  expect(allRoles.getByText("Muddled Cooper")).toBeVisible();
  expect(screen.queryByText(/Before showing the Roles/)).toBeNull();
});
