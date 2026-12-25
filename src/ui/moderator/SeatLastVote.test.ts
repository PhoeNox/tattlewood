// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import type { VotingRules } from "../../content/rulebook";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import { openSeatDetails } from "../table/seatMenu.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function showGame(deadVotes: VotingRules["deadVotes"]) {
  const { rulebook, roleSet } = islandPair();
  const voting = { ...rulebook.voting, deadVotes };
  const game: Game = {
    ...emptyGame,
    rulebook: { ...rulebook, voting },
    roleSet,
    seats: [
      { id: "s1", playerName: "Anna" },
      { id: "s2", playerName: "Ben", life: "dead" },
      { id: "s3", playerName: "Clara", life: "pendingDeath" },
    ],
  };
  const storage = emptyGameStorage();
  storage.keepGame(game);
  const room = inMemoryRoom().host();
  renderModerator(room, storage);
}

function seat(name: string): HTMLElement {
  const circle = screen.getByRole("list", { name: "Seats" });
  return within(circle).getByRole("button", { name: new RegExp(`^${name}`) });
}

test("the Moderator takes a last vote away and gives it back", async () => {
  const user = userEvent.setup();
  showGame("onePerDeath");
  expect(seat("Anna")).not.toHaveTextContent("has a vote");
  expect(seat("Ben")).toHaveTextContent("has a vote");
  expect(seat("Clara")).not.toHaveTextContent("has a vote");

  await openSeatDetails(user, "Ben");
  const lastVote = within(screen.getByRole("region", { name: "Last vote" }));
  expect(lastVote.getByRole("button", { name: "Available" })).toHaveAttribute("aria-pressed", "true");
  await user.click(lastVote.getByRole("button", { name: "Spent" }));

  expect(lastVote.getByRole("button", { name: "Spent" })).toHaveAttribute("aria-pressed", "true");
  expect(seat("Ben")).not.toHaveTextContent("has a vote");

  await user.click(lastVote.getByRole("button", { name: "Available" }));

  expect(seat("Ben")).toHaveTextContent("has a vote");
});

test("without a last vote in the Rulebook there is none to take away", async () => {
  const user = userEvent.setup();
  showGame("unlimited");

  await openSeatDetails(user, "Ben");

  expect(screen.queryByRole("region", { name: "Last vote" })).toBeNull();
  expect(seat("Ben")).toHaveTextContent("has a vote");
});
