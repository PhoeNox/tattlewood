// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import islandRoleSet from "../../content/testing/islandRoleSet.yaml?raw";
import islandRulebook from "../../content/testing/islandRulebook.yaml?raw";
import { playerOf } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { chooseRole, renderModerator, takeStep } from "./moderatorScreen.fixtures";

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

test("the Moderator chooses, deals, adjusts and shows the Roles", async () => {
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

  await takeStep("Deal the Roles");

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

  await takeStep("Show the Roles");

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
