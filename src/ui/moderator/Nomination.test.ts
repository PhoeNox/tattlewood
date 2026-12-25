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
import { applyPlayerAction } from "../../table/playerAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openTableMenu } from "../table/drawers.fixtures";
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

function showDayOne(game = dayOne()) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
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

test("a click on a Marker picks its Seat as well while a nomination is entered", async () => {
  const mark: ModeratorAction = { type: "placeMarker", seat: "s2", marker: "Owes a favour" };
  const marked = applyModeratorAction(dayOne(), mark, Math.random);
  const { user } = showDayOne(marked);
  await beginNomination(user, "Anna");

  await user.click(screen.getByRole("button", { name: "Remove Marker Owes a favour" }));

  expect(screen.getByText("Anna nominates Ben")).toBeVisible();
  expect(screen.getByRole("button", { name: "Remove Marker Owes a favour" })).toBeVisible();
});

test("a held Enter on any part of a Seat picks it only once", async () => {
  const marked = ["First", "Second", "Third"].reduce((game, marker) => {
    const mark: ModeratorAction = { type: "placeMarker", seat: "s2", marker };
    return applyModeratorAction(game, mark, Math.random);
  }, dayOne());
  const { user } = showDayOne(marked);
  const seat = within(pictureOf("Ben").closest("li")!);
  const parts = seat.getAllByRole("button");
  expect(parts).toHaveLength(5);

  for (const part of parts) {
    await beginNomination(user, "Anna");
    part.focus();
    await user.keyboard("{Enter>3/}");

    expect(screen.getByText("Anna nominates Ben")).toBeVisible();
    expect(shownMenu("Ben")).toBeUndefined();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(seat.getAllByRole("button")).toContain(document.activeElement);
    await takeStep("Cancel the nomination");
  }
});

test("the Moderator sees a hand raised before the vote, and no count", () => {
  const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };
  const nominated = applyModeratorAction(dayOne(), nominate, Math.random);
  const raising = { type: "raiseHand", raised: true, attempt: nominated.voteAttempt } as const;
  const raised = applyPlayerAction(nominated, "s3", raising, 0);

  showDayOne(raised);

  expect(pictureOf("Clara")).toHaveTextContent("hand raised");
  expect(pictureOf("Dora")).not.toHaveTextContent("hand raised");
  expect(screen.queryByText(/1 of 2/)).toBeNull();
  expect(screen.queryByText(/leads/)).toBeNull();
});

test("a new game ends the entering of a nomination", async () => {
  const { user, storage } = showDayOne();
  await beginNomination(user, "Anna");

  await openTableMenu();
  await user.click(screen.getByRole("button", { name: "New game" }));
  await user.click(screen.getByRole("button", { name: "Clear and start anew" }));
  await user.click(pictureOf("Ben"));

  expect(screen.queryByText(/Whom does/)).toBeNull();
  expect(shownMenu("Ben")).toBeVisible();
  expect(storage.game()?.nominations).toEqual([]);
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

test("a nomination is told as before once a winner is chosen, who stays in the centre", async () => {
  const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };
  const nominated = applyModeratorAction(dayOne(), nominate, Math.random);
  const { user } = showDayOne(nominated);
  expect(screen.getByRole("heading", { name: "2 votes needed" })).toBeVisible();

  await openTableMenu();
  await user.selectOptions(screen.getByLabelText("Winning Team"), "Islanders");

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(middle().getByText("Day 1")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "2 votes needed" })).toBeNull();
  expect(middle().getByText("Anna nominates Ben")).toBeVisible();
  expect(middle().getByText("The vote begins soon.")).toBeVisible();
  expect(middle().queryByText(/^0/)).toBeNull();

  await takeStep("Start the vote");
  expect(middle().getByText("0 of 2")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "0 of 2" })).toBeNull();
  await takeStep("Close the vote");
  await beginNomination(user, "Clara");

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(screen.getByText("Whom does Clara nominate?")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Whom does Clara nominate?" })).toBeNull();
});
