// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { act, fireEvent, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { pictureOf } from "../table/seatMenu.fixtures";
import {
  beginNomination, byDay, nextSteps, nominated, renderModerator, takeStep,
} from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function showTable(game: Game) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
  renderModerator(inMemoryRoom().host(), storage);
  return { user: userEvent.setup(), storage };
}

/** Anna and Ben are to be found dead. */
function withPendingDeaths(day = byDay([
  { id: "s1", playerName: "Anna" },
  { id: "s2", playerName: "Ben" },
  { id: "s3", playerName: "Clara" },
])): Game {
  const marks: ModeratorAction[] = ["s1", "s2"].map((seat) => ({
    type: "changeLife", seat, life: "pendingDeath",
  }));
  return marks.reduce((game, mark) => applyModeratorAction(game, mark, Math.random), day);
}

test("by day the Moderator reveals all Pending Deaths, and a double click does not end the day as well", async () => {
  const { user, storage } = showTable(withPendingDeaths());
  expect(nextSteps()).toEqual(["Reveal 2 deaths", "Begin Night 2"]);
  const reveal = screen.getByRole("button", { name: "Reveal 2 deaths" });
  expect(reveal).toHaveAttribute("title", "Anna, Ben");

  await user.click(reveal);
  await user.click(screen.getByRole("button", { name: "Begin Night 2" }));

  expect(storage.game()?.seats.map(({ life }) => life)).toEqual(["dead", "dead", undefined]);
  expect(pictureOf("Anna")).toHaveTextContent("dead");
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();
  expect(nextSteps()).toEqual(["Begin Night 2"]);
  expect(screen.getByRole("button", { name: "Begin Night 2" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Recall everyone" }));
  expect(screen.queryByText("The Moderator asks everyone back to the table")).toBeNull();
});

test("in a Nomination Pending Deaths can be revealed while no Vote runs", async () => {
  const { user, storage } = showTable(withPendingDeaths());

  await beginNomination(user, "Clara");
  expect(nextSteps()).toEqual(["Cancel the nomination", "Reveal 2 deaths"]);
  await user.click(pictureOf("Ben"));
  expect(nextSteps()).toEqual(["Start the vote", "Cancel the nomination", "Reveal 2 deaths"]);
  await takeStep("Start the vote");
  expect(nextSteps()).toEqual(["End the pointer early", "Cancel the nomination"]);
  await takeStep("End the pointer early");
  await takeStep("Reveal 2 deaths");

  expect(storage.game()?.seats.map(({ life }) => life)).toEqual(["dead", "dead", undefined]);
  expect(nextSteps()).toEqual(["Start the vote", "Cancel the nomination"]);
});

test("a click meant for the Pointer that has just come to its end does not end the day", async () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const { storage } = showTable(nominated());
  await takeStep("Start the vote");
  screen.getByRole("button", { name: "End the pointer early" }).focus();
  while (storage.game()?.nominations[0].state !== "closed") {
    await act(() => vi.advanceTimersByTime(100));
  }

  const beginNight = screen.getByRole("button", { name: "Begin Night 2" });
  expect(beginNight).toHaveFocus();
  await fireEvent.click(beginNight);

  expect(screen.queryByRole("heading", { name: "Night 2" })).toBeNull();
  await takeStep("Begin Night 2");
  expect(screen.getByRole("heading", { name: "Night 2" })).toBeVisible();
});

/** Three Seats and a game whose Roles nobody has chosen yet. */
function preparing(): Game {
  const seats = ["Anna", "Ben", "Clara"].map((playerName) => ({ id: playerName, playerName }));
  const choosing: ModeratorAction = { type: "chooseGame", ...islandPair() };
  return applyModeratorAction({ ...emptyGame, seats }, choosing, Math.random);
}

test("the Moderator deals once Roles are chosen, and a double click neither shows them nor deals twice", async () => {
  const { user, storage } = showTable(preparing());
  const kept = vi.spyOn(storage, "keepGame");
  const deal = screen.getByRole("button", { name: "Deal the Roles" });
  expect(deal).toBeDisabled();
  expect(screen.getByText(/^First choose the Roles/)).toBeVisible();
  await openDrawer("Deal");
  await user.click(screen.getByRole("button", { name: "One more Tide Reader" }));
  expect(screen.queryByText(/^First choose the Roles/)).toBeNull();
  expect(deal).toHaveAttribute("title", expect.stringMatching(/^Tattlewood deals .* at random/));

  await user.click(deal);
  const show = screen.getByRole("button", { name: "Show the Roles" });
  expect(show).toHaveFocus();
  await user.click(show);

  expect(show).toHaveAttribute("title", expect.stringMatching(/^Each Seat then sees/));
  await takeStep("Deal again");
  expect(kept).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole("button", { name: "Deal again" }));
  expect(kept).toHaveBeenCalledTimes(2);

  await takeStep("Show the Roles");
  const begin = screen.getByRole("button", { name: "Begin Day 1" });
  expect(begin).toHaveFocus();
  await user.click(begin);
  expect(screen.getByRole("heading", { name: "Night 1" })).toBeVisible();
});
