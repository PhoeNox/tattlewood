// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { discOf } from "../table/disc.fixtures";
import { openSeatDetails, openSeatMenu, pictureOf, shownMenu } from "../table/seatMenu.fixtures";
import { beginNomination, nextSteps, renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function dayOne(): Game {
  const seats = ["Anna", "Ben", "Clara", "Dora"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const { rulebook, roleSet } = islandPair();
  const actions: ModeratorAction[] = [
    { type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

function middle() {
  return within(screen.getByRole("main").querySelector<HTMLElement>(".middle")!);
}

function showDayOne() {
  const storage = emptyGameStorage();
  storage.keepGame(dayOne());
  renderModerator(inMemoryRoom().host(), storage);
  return { user: userEvent.setup(), storage };
}

test("the Moderator enters a nomination at the two Seats, runs the vote and sees who leads", async () => {
  const { user } = showDayOne();

  await beginNomination(user, "Anna");
  expect(shownMenu("Anna")).toBeUndefined();
  expect(screen.getByRole("heading", { name: "Whom does Anna nominate?" })).toBeVisible();
  expect(middle().getByText("Day 1")).toBeVisible();
  expect(nextSteps()).toEqual(["Cancel the nomination"]);
  await user.click(discOf("Ben"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Anna nominates Ben")).toBeVisible();
  expect(screen.getByRole("heading", { name: "2 votes needed" })).toBeVisible();
  expect(screen.queryByText(/0 of 2/)).toBeNull();
  expect(nextSteps()).toEqual(["Start the vote", "Cancel the nomination"]);
  await takeStep("Start the vote");
  expect(screen.getByRole("heading", { name: "0 of 2" })).toBeVisible();
  expect(middle().getByText("Day 1")).toBeVisible();

  await openSeatDetails(user, "Clara");
  const votes = within(screen.getByRole("group", { name: "Day 1: Anna nominates Ben" }));
  await user.click(votes.getByRole("checkbox", { name: "Hand raised" }));
  await user.clear(votes.getByRole("spinbutton", { name: "Weight" }));
  await user.type(votes.getByRole("spinbutton", { name: "Weight" }), "2");
  await user.tab();

  expect(screen.getByRole("heading", { name: "2 of 2" })).toBeVisible();
  expect(pictureOf("Clara")).toHaveTextContent("hand raised");
  await takeStep("Close the vote");

  expect(middle().getByText(/Ben leads/).closest("p")).toHaveTextContent(
    "Ben leads with 2 votes. 2 votes needed. That is enough.",
  );
  expect(middle().getByText("Anna nominates Ben")).toBeVisible();
  expect(nextSteps()).toEqual(["Begin Night 2"]);
});

test("the menu tells how often a Seat took part, and offers a Nomination only by day while none is open", async () => {
  const { user } = showDayOne();
  const nominate = { name: /^Nominates …/ };
  const anna = await openSeatMenu(user, "Anna");
  expect(anna.getByRole("button", nominate)).toHaveTextContent("Nominates … 0 of 1 today");
  expect(anna.getByText(/^Was nominated/)).toHaveTextContent("Was nominated: 0 of 1 today");

  await beginNomination(user, "Anna");
  await user.click(pictureOf("Ben"));

  let ben = await openSeatMenu(user, "Ben");
  expect(ben.queryByRole("button", nominate)).toBeNull();
  expect(ben.getByText(/^Nominated/)).toHaveTextContent("Nominated: 0 of 1 today");
  expect(ben.getByText(/^Was nominated/)).toHaveTextContent("Was nominated: 1 of 1 today");
  await takeStep("Start the vote");
  await takeStep("Close the vote");
  ben = await openSeatMenu(user, "Ben");
  expect(ben.getByRole("button", nominate)).toBeVisible();

  await takeStep("Begin Night 2");
  ben = await openSeatMenu(user, "Ben");
  expect(ben.queryByRole("button", nominate)).toBeNull();
  expect(ben.queryByText(/ominated/)).toBeNull();
});

test("a nomination can be cancelled while it is entered and until its vote ends", async () => {
  const { user, storage } = showDayOne();

  await beginNomination(user, "Anna");
  expect(pictureOf("Anna")).toHaveFocus();
  await takeStep("Cancel the nomination");
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();
  await user.click(pictureOf("Ben"));
  expect(shownMenu("Ben")).toBeVisible();

  await beginNomination(user, "Anna");
  await user.keyboard("{Escape}");
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();
  expect(pictureOf("Anna")).toHaveFocus();

  await beginNomination(user, "Anna");
  await user.click(pictureOf("Ben"));
  await takeStep("Start the vote");
  await takeStep("Cancel the nomination");

  expect(screen.queryByText("Anna nominates Ben")).toBeNull();
  expect(storage.game()?.nominations).toEqual([]);
});
