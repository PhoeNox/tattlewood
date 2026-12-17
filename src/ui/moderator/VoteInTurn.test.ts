// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import ModeratorScreen from "./ModeratorScreen.svelte";
import { rememberedVotePace } from "./votePaceSetting";

beforeEach(() => {
  localStorage.clear();
  currentLanguage.choose("en");
});

function nominated(): Game {
  const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

function nominations() {
  return within(screen.getByRole("region", { name: "Nominations" }));
}

test("the Moderator sets the pace, starts the pointer and ends it early", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(nominated());
  render(ModeratorScreen, { room: inMemoryRoom().host(), storage });

  await user.click(screen.getByText("Pace of a vote in turn"));
  await user.clear(screen.getByLabelText("Seconds per Seat"));
  await user.type(screen.getByLabelText("Seconds per Seat"), "5");
  await user.tab();
  expect(rememberedVotePace()).toBe(5000);

  await user.click(nominations().getByRole("button", { name: "Start the vote" }));
  expect(storage.game()?.nominations?.[0].pointer).toMatchObject({ pace: 5000, reached: [] });
  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent(
    "The pointer starts at the Seat after Ben.",
  );
  expect(nominations().queryByRole("button", { name: "Close the vote" })).toBeNull();

  await user.click(nominations().getByRole("button", { name: "End the pointer early" }));

  expect(storage.game()?.nominations?.[0]).toMatchObject({ state: "entered", votes: [] });
  expect(nominations().getByRole("button", { name: "Start the vote" })).toBeVisible();
  expect(nominations().getByText(/did not count/)).toBeVisible();
});
