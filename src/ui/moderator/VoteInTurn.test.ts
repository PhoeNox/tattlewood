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

test("without a setting the pace is 0.8 seconds, which German writes with a comma", async () => {
  renderModerator(inMemoryRoom().host());
  expect(screen.getByText("0.8 s per Seat")).toBeVisible();
  expect(rememberedVotePace()).toBe(800);

  await act(() => currentLanguage.choose("de"));

  expect(screen.getByText("0,8 s je Platz")).toBeVisible();
});

test.each([
  { typed: "0.3", kept: 300 },
  { typed: "5", kept: 5000 },
  { typed: "1.1", kept: 1100 },
  { typed: "0.2", kept: 800 },
  { typed: "5.1", kept: 800 },
  { typed: "0.75", kept: 800 },
])("a pace of $typed seconds typed in leaves one of $kept milliseconds", async ({ typed, kept }) => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());
  await user.click(screen.getByText("Pace of a vote in turn"));
  const field = screen.getByLabelText("Seconds per Seat");

  await user.clear(field);
  await user.type(field, typed);
  await user.tab();

  expect(rememberedVotePace()).toBe(kept);
  expect(field).toHaveValue(kept / 1000);
});

test.each([
  { stored: 300, used: 300 },
  { stored: 1250, used: 1250 },
  { stored: 5000, used: 5000 },
  { stored: 250, used: 800 },
  { stored: 30_000, used: 800 },
])("a pace of $stored ms set earlier is used as $used ms", ({ stored, used }) => {
  rememberVotePace(stored);

  expect(rememberedVotePace()).toBe(used);
});

test("the setting says what the pace is, and only its tooltip warns of short ones", async () => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());

  await user.click(screen.getByText("Pace of a vote in turn"));

  expect(screen.getByText(/The pointer takes this long from Seat to Seat/)).toBeVisible();
  expect(screen.getByLabelText("Seconds per Seat"))
    .toHaveAttribute("title", "Very short paces leave no time to react.");
  expect(screen.queryByText(/no time to react/)).toBeNull();
});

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
  expect(screen.getByRole("heading", { name: "3" })).toBeVisible();
  expect(nominations().queryByRole("button", { name: "Close the vote" })).toBeNull();

  await user.click(nominations().getByRole("button", { name: "End the pointer early" }));

  expect(storage.game()?.nominations?.[0]).toMatchObject({ state: "entered", votes: [] });
  expect(nominations().getByRole("button", { name: "Start the vote" })).toBeVisible();
  expect(nominations().getByText(/did not count/)).toBeVisible();
});

test("the Moderator sees the countdown and then the Pointer reach the Seats, and only the hands reached are counted", async () => {
  vi.useFakeTimers();
  const storage = emptyGameStorage();
  storage.keepGame(nominated());
  rememberVotePace(2000);
  renderModerator(inMemoryRoom().host(), storage);
  await fireEvent.click(nominations().getByRole("button", { name: "Start the vote" }));
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  await fireEvent.click(seats.getByRole("button", { name: /^Clara/ }));
  await fireEvent.click(screen.getByRole("checkbox", { name: "Hand raised" }));
  const countdowns = [];
  for (const milliseconds of [0, 1000, 1000, 1000]) {
    await act(() => vi.advanceTimersByTime(milliseconds));
    countdowns.push(within(screen.getByRole("main")).getByRole("heading").textContent?.trim());
  }
  expect(countdowns).toEqual(["3", "2", "1", "Go"]);

  await act(() => vi.advanceTimersByTime(2000));

  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent("Pointer at Clara");
  expect(screen.getByRole("heading", { name: "1 of 2" })).toBeVisible();
  expect(nominations().getByRole("listitem")).toHaveTextContent("Anna nominates Ben: 1 vote");
});
