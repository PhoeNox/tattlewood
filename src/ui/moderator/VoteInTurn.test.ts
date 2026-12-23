// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { act, fireEvent, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderModerator } from "./moderatorScreen.fixtures";
import { rememberedVotePace, rememberVotePace } from "./votePaceSetting";

beforeEach(() => {
  localStorage.clear();
  currentLanguage.choose("en");
});

afterEach(() => {
  vi.useRealTimers();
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
  renderModerator(inMemoryRoom().host(), storage);

  await user.click(screen.getByText("Pace of a vote in turn"));
  await user.clear(screen.getByLabelText("Seconds per Seat"));
  await user.type(screen.getByLabelText("Seconds per Seat"), "5");
  await user.tab();
  expect(rememberedVotePace()).toBe(5000);

  await user.click(nominations().getByRole("button", { name: "Start the vote" }));
  expect(storage.game()?.nominations[0].timetable).toMatchObject({ pace: 5000 });
  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent(
    "The pointer starts at the Seat after Ben.",
  );
  expect(nominations().queryByRole("button", { name: "Close the vote" })).toBeNull();

  await user.click(nominations().getByRole("button", { name: "End the pointer early" }));

  expect(storage.game()?.nominations?.[0]).toMatchObject({ state: "entered", votes: [] });
  expect(nominations().getByRole("button", { name: "Start the vote" })).toBeVisible();
  expect(nominations().getByText(/did not count/)).toBeVisible();
});

test("the Moderator sees the Pointer reach the Seats, and only the hands reached are counted", async () => {
  vi.useFakeTimers();
  const storage = emptyGameStorage();
  storage.keepGame(nominated());
  rememberVotePace(2000);
  renderModerator(inMemoryRoom().host(), storage);
  await fireEvent.click(nominations().getByRole("button", { name: "Start the vote" }));
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  await fireEvent.click(seats.getByRole("button", { name: /^Clara/ }));
  await fireEvent.click(screen.getByRole("checkbox", { name: "Hand raised" }));
  expect(screen.getByRole("heading", { name: "0 of 2" })).toBeVisible();

  await act(() => vi.advanceTimersByTime(5000));

  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent("Pointer at Clara");
  expect(screen.getByRole("heading", { name: "1 of 2" })).toBeVisible();
  expect(nominations().getByRole("listitem")).toHaveTextContent("Anna nominates Ben: 1 vote");
});
