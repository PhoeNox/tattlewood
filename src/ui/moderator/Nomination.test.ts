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
import { openDrawer, openMenu } from "../table/drawers.fixtures";
import { discOf } from "../table/disc.fixtures";
import { renderModerator } from "./moderatorScreen.fixtures";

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

function seatButton(name: string) {
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  return seats.getByRole("button", { name: new RegExp(`^${name}`) });
}

function nominations() {
  return within(screen.getByRole("region", { name: "Nominations" }));
}

test("the Moderator enters a nomination by clicking two Seats, runs the vote and sees who leads", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(dayOne());
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");

  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
  const middle = within(screen.getByRole("main"));
  expect(screen.getByRole("heading", { name: "Who nominates?" })).toBeVisible();
  expect(middle.getByText("Day 1")).toBeVisible();
  await user.click(seatButton("Anna"));
  expect(screen.getByRole("heading", { name: "Whom does Anna nominate?" })).toBeVisible();
  await user.click(discOf("Ben"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getAllByText("Anna nominates Ben")).toHaveLength(2);
  expect(screen.getByRole("heading", { name: "2 votes needed" })).toBeVisible();
  expect(screen.queryByText(/0 of 2/)).toBeNull();
  expect(nominations().getByRole("listitem").textContent?.trim()).toBe("Anna nominates Ben");
  await user.click(nominations().getByRole("button", { name: "Start the vote" }));
  expect(screen.getByRole("heading", { name: "0 of 2" })).toBeVisible();
  expect(middle.getByText("Day 1")).toBeVisible();

  await user.click(seatButton("Clara"));
  const votes = within(screen.getByRole("group", { name: "Day 1: Anna nominates Ben" }));
  await user.click(votes.getByRole("checkbox", { name: "Hand raised" }));
  await user.clear(votes.getByRole("spinbutton", { name: "Weight" }));
  await user.type(votes.getByRole("spinbutton", { name: "Weight" }), "2");
  await user.tab();

  expect(screen.getByRole("heading", { name: "2 of 2" })).toBeVisible();
  expect(seatButton("Clara")).toHaveTextContent("hand raised");
  await openDrawer("Game");
  await user.click(nominations().getByRole("button", { name: "Close the vote" }));

  expect(nominations().getByText(/Ben leads/).closest("p")).toHaveTextContent(
    "Ben leads with 2 votes. 2 votes needed. That is enough.",
  );
  expect(nominations().getByRole("listitem")).toHaveTextContent("Anna nominates Ben: 2 votes");
  expect(nominations().getByText("Anna 1")).toBeVisible();
  expect(nominations().getByText("Ben 1")).toBeVisible();
});

test("a click on a Marker picks its Seat as well while a nomination is entered", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const mark: ModeratorAction = { type: "placeMarker", seat: "s2", marker: "Owes a favour" };
  const marked = applyModeratorAction(dayOne(), mark, Math.random);
  storage.keepGame(marked);
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");
  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));

  await user.click(screen.getByRole("button", { name: "Remove Marker Owes a favour" }));

  expect(screen.getByRole("heading", { name: "Whom does Ben nominate?" })).toBeVisible();
});

test("a held Enter on any part of a Seat picks it only once", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const marked = ["First", "Second", "Third"].reduce((game, marker) => {
    const mark: ModeratorAction = { type: "placeMarker", seat: "s2", marker };
    return applyModeratorAction(game, mark, Math.random);
  }, dayOne());
  storage.keepGame(marked);
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");
  const seat = within(seatButton("Ben").closest("li")!);
  const parts = seat.getAllByRole("button");
  expect(parts).toHaveLength(5);

  for (const part of parts) {
    await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
    part.focus();
    await user.keyboard("{Enter>3/}");

    expect(screen.getByRole("heading", { name: "Whom does Ben nominate?" })).toBeVisible();
    await user.click(nominations().getByRole("button", { name: "Cancel the nomination" }));
  }
});

test("the Moderator sees a hand raised before the vote, and no count", async () => {
  const storage = emptyGameStorage();
  const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };
  const nominated = applyModeratorAction(dayOne(), nominate, Math.random);
  const raising = { type: "raiseHand", raised: true, attempt: nominated.voteAttempt } as const;
  const raised = applyPlayerAction(nominated, "s3", raising, 0);
  storage.keepGame(raised);

  const host = inMemoryRoom().host();
  renderModerator(host, storage);
  await openDrawer("Game");

  expect(seatButton("Clara")).toHaveTextContent("hand raised");
  expect(seatButton("Dora")).not.toHaveTextContent("hand raised");
  expect(screen.queryByText(/1 of 2/)).toBeNull();
  expect(nominations().getByRole("listitem").textContent?.trim()).toBe("Anna nominates Ben");
});

test("another Seat is picked as nominator when the first one is deleted meanwhile", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(dayOne());
  renderModerator(inMemoryRoom().host(), storage);
  await user.click(seatButton("Anna"));
  await openDrawer("Game");
  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
  await user.click(seatButton("Anna"));

  await openDrawer("Seat");
  await user.click(screen.getByRole("button", { name: "Delete Seat" }));
  await user.click(seatButton("Ben"));

  expect(screen.getByRole("heading", { name: "Whom does Ben nominate?" })).toBeVisible();
});

test("a change of Phase ends the entering of a nomination", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(dayOne());
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");
  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
  await user.click(seatButton("Anna"));

  await user.click(screen.getByRole("button", { name: "Begin Night 2" }));
  await user.click(seatButton("Ben"));

  expect(screen.getByRole("heading", { name: "Night 2" })).toBeVisible();
  expect(seatButton("Ben")).toHaveAttribute("aria-pressed", "true");
});

test("a nomination can be cancelled while it is entered", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(dayOne());
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("Game");

  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
  await user.click(nominations().getByRole("button", { name: "Cancel the nomination" }));
  await user.click(seatButton("Anna"));
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();

  await openDrawer("Game");
  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));
  await user.click(seatButton("Anna"));
  await user.click(seatButton("Ben"));
  await user.click(nominations().getByRole("button", { name: "Cancel the nomination" }));

  expect(screen.queryByText("Anna nominates Ben")).toBeNull();
  expect(nominations().getAllByText("nobody yet")).toHaveLength(2);
});

test("the winner stays in the centre while a nomination is current or being entered", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const nominate: ModeratorAction = { type: "nominate", nominator: "s1", nominee: "s2" };
  const nominated = applyModeratorAction(dayOne(), nominate, Math.random);
  storage.keepGame(nominated);
  const host = inMemoryRoom().host();
  renderModerator(host, storage);
  await openDrawer("Game");
  expect(screen.getByRole("heading", { name: "2 votes needed" })).toBeVisible();

  await openMenu();
  await user.selectOptions(screen.getByLabelText("Winning Team"), "Islanders");

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(within(screen.getByRole("main")).getByText("Day 1")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "2 votes needed" })).toBeNull();

  await user.click(nominations().getByRole("button", { name: "Start the vote" }));
  await user.click(nominations().getByRole("button", { name: "Close the vote" }));
  await user.click(nominations().getByRole("button", { name: "Enter a nomination" }));

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Who nominates?" })).toBeNull();
});
