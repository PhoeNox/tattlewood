// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import islandRoleSet from "../../content/testing/islandRoleSet.yaml?raw";
import islandRulebook from "../../content/testing/islandRulebook.yaml?raw";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { chooseGame } from "../../table/chooseGame";
import { dealRoles } from "../../table/dealRoles";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { discOf } from "../table/disc.fixtures";
import { openSeatDetails } from "../table/seatMenu.fixtures";
import { chooseRole, renderModerator } from "./moderatorScreen.fixtures";
import RoleSetup from "./RoleSetup.svelte";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("tattlewood.rulebook.island-rules", islandRulebook);
  localStorage.setItem("tattlewood.roleSet.fog-over-the-island", islandRoleSet);
  currentLanguage.choose("en");
});
afterEach(() => vi.useRealTimers());

const names = ["Anna", "Ben", "Clara", "David", "Emil"];

async function seatedTable() {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  renderModerator(room.host());
  const players = names.map((name) => playerOf(room.join(), name));
  for (const name of names) {
    await user.click(await screen.findByRole("button", { name: `Give ${name} a Seat` }));
  }
  return { user, players };
}

function setup() {
  return within(screen.getByRole("region", { name: "Roles" }));
}

function seats(): HTMLElement[] {
  return within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
}

test("the Moderator chooses, deals, adjusts and shows the Roles", { timeout: 15_000 }, async () => {
  const { user, players } = await seatedTable();

  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("radio", { name: "Fog over the Island" }));
  await user.click(screen.getByRole("button", { name: "Play this game" }));

  expect(setup().getByText("Resident")).toBeVisible();
  expect(setup().getByText("Chosen 0, suggested 3")).toBeVisible();
  for (const role of ["Tide Reader", "Tide Reader", "Net Mender", "Pebble Painter"]) {
    await user.click(setup().getByRole("button", { name: `One more ${role}` }));
  }
  await user.click(setup().getByRole("button", { name: "One fewer Pebble Painter" }));
  await user.click(setup().getByRole("button", { name: "One more Muddled Cooper" }));
  await user.click(setup().getByRole("button", { name: "One more Lantern Thief" }));
  expect(setup().getByText("Chosen 3, suggested 3")).toBeVisible();
  expect(setup().getByText("Chosen 1, suggested 0")).toBeVisible();
  expect(setup().getByText("5 Roles for 5 Seats")).toBeVisible();

  await user.click(setup().getByRole("button", { name: "Deal the Roles" }));

  const dealt = seats().map((seat) => seat.querySelector(".disc")?.textContent);
  expect(dealt.sort()).toEqual(
    ["Lantern Thief", "Muddled Cooper", "Net Mender", "Tide Reader", "Tide Reader"],
  );
  const muddled = seats().find((seat) => seat.textContent.includes("Muddled Cooper"))!;
  const playerName = names.find((name) => muddled.textContent.includes(name))!;
  await chooseRole(playerName, "Believed Role", "Tide Reader");
  expect(within(muddled).getByText("believes Tide Reader")).toBeVisible();
  expect(players.map((player) => get(player.view)?.believedRole)).toEqual(
    [undefined, undefined, undefined, undefined, undefined],
  );

  await openDrawer("Deal");
  await user.click(setup().getByRole("button", { name: "Show the Roles" }));

  await vi.waitFor(() => {
    const believed = players.map((player) => get(player.view)?.believedRole);
    expect(believed.sort()).toEqual(
      ["lantern-thief", "net-mender", "tide-reader", "tide-reader", "tide-reader"],
    );
  });
  expect(screen.queryByRole("region", { name: "Roles" })).toBeNull();
  expect(screen.getByRole("region", { name: "Night Order" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Choose a game" })).toBeNull();
});

test("choosing another game warns of what is lost, choosing the first one does not", async () => {
  const { user } = await seatedTable();
  const warning = () => screen.queryByText(/everything but the Seats and names is cleared/);
  const chooseGame = () => user.click(screen.getByRole("button", { name: "Choose a game" }));

  await chooseGame();
  expect(warning()).toBeNull();
  await user.click(screen.getByRole("radio", { name: "Fog over the Island" }));
  await user.click(screen.getByRole("button", { name: "Play this game" }));
  await chooseGame();
  expect(warning()).toHaveTextContent("Guesses, Bluffs and notes of the Players");
  currentLanguage.choose("de");
  expect(await screen.findByText(/alles außer den Plätzen und Namen gelöscht/))
    .toHaveTextContent("Vermutungen, Bluffs und Notizen der Mitspielenden");
});

test("quick clicks on a Role count each count", async () => {
  const { user } = await seatedTable();
  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("radio", { name: "Fog over the Island" }));
  await user.click(screen.getByRole("button", { name: "Play this game" }));
  const more = setup().getByRole("button", { name: "One more Tide Reader" });

  await user.pointer(Array(3).fill({ keys: "[MouseLeft]", target: more }));

  expect(setup().getByText("3 Roles for 5 Seats")).toBeVisible();
});

test("two quick clicks deal the Roles once", async () => {
  const user = userEvent.setup();
  const onact = vi.fn();
  render(RoleSetup, { ...islandPair(), seatCount: 5, dealtRoles: [], onact });
  vi.setSystemTime(Date.UTC(2026, 0, 1));
  const deal = screen.getByRole("button", { name: "Deal the Roles" });
  expect(deal).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "One more Tide Reader" }));

  await user.click(deal);
  await user.click(deal);

  expect(onact).toHaveBeenCalledOnce();
});

test("after a reload the Roles already dealt are still chosen and can be dealt again", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const seats = names.map((playerName) => ({ id: playerName, playerName }));
  const roles = ["tide-reader", "tide-reader", "lantern-thief"];
  const chosen = chooseGame({ ...emptyGame, seats }, { type: "chooseGame", ...islandPair() });
  storage.keepGame(dealRoles(chosen, roles, Math.random));
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Deal");
  expect(setup().getByText("3 Roles for 5 Seats")).toBeVisible();
  expect(setup().getByText("Chosen 2, suggested 3")).toBeVisible();

  await user.click(setup().getByRole("button", { name: "Deal again" }));

  const dealt = storage.game()?.seats.flatMap((seat) => seat.trueRole ?? []);
  expect(dealt?.sort()).toEqual(roles.sort());
});

test("the Moderator changes Role and Team of a Seat each on its own", async () => {
  const { user } = await seatedTable();
  await user.click(screen.getByRole("button", { name: "Choose a game" }));
  await user.click(screen.getByRole("radio", { name: "Fog over the Island" }));
  await user.click(screen.getByRole("button", { name: "Play this game" }));

  await chooseRole("Anna", "True Role", "False Pilot");
  await openSeatDetails(user, "Anna");
  await user.selectOptions(screen.getByLabelText("Team"), "Islanders");
  await chooseRole("Anna", "True Role", "Kelp Farmer");

  expect(within(seats()[0]).getByRole("img", { name: "Islanders" })).toBeVisible();
  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Kelp Farmer, Islanders");
  await openSeatDetails(user, "Anna");
  expect(screen.getByLabelText("Team")).toHaveDisplayValue("Islanders");
  expect(within(seats()[0]).queryByText(/^believes/)).toBeNull();
});
