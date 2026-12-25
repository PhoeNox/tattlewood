// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { act, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import type { Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { discOf, votesShown } from "../table/disc.fixtures";
import { pictureOf } from "../table/seatMenu.fixtures";
import {
  beginNomination, byDay, nominated, renderModerator, takeStep,
} from "./moderatorScreen.fixtures";
import { rememberVotePace } from "./votePaceSetting";

beforeEach(() => {
  localStorage.clear();
  rememberVotePace(1000);
  currentLanguage.choose("en");
});

function acting(start: Game, ...actions: ModeratorAction[]): Game {
  return actions.reduce((game, action) => applyModeratorAction(game, action, Math.random), start);
}

const annasRole: ModeratorAction = {
  type: "changeIdentity", seat: "s1", field: "trueRole", value: "tide-reader",
};

function show(game: Game) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
  renderModerator(inMemoryRoom().host(), storage);
}

function arrow() {
  return document.querySelector("main .nomination-arrow");
}

test("from the Nomination until the Vote is closed both Seats tell their part, and an arrow leads from one to the other", async () => {
  vi.useFakeTimers();
  show(nominated());
  const isTold = () => {
    expect(pictureOf("Anna")).toHaveTextContent("nominates");
    expect(pictureOf("Ben")).toHaveTextContent("is nominated");
    expect(pictureOf("Clara")).not.toHaveTextContent(/nominate/);
    expect(arrow()).not.toBeNull();
  };
  isTold();

  await takeStep("Start the vote");
  isTold();
  await act(() => vi.advanceTimersByTime(4000));
  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent("Pointer at Clara");
  isTold();

  await act(() => vi.advanceTimersByTime(2250));
  expect(screen.getByText("The vote is closed.")).toBeVisible();
  expect(pictureOf("Anna")).not.toHaveTextContent(/nominate/);
  expect(pictureOf("Ben")).not.toHaveTextContent(/nominate/);
  expect(arrow()).toBeNull();
});

test("whoever nominates themself has one label and no arrow", async () => {
  const user = userEvent.setup();
  const seats = ["Anna", "Ben"].map((playerName, index) => ({ id: `s${index + 1}`, playerName }));
  show(byDay(seats));

  await beginNomination(user, "Ben");
  await user.click(pictureOf("Ben"));

  expect(pictureOf("Ben")).toHaveTextContent("self-nominated");
  expect(pictureOf("Anna")).not.toHaveTextContent(/nominate/);
  expect(arrow()).toBeNull();
});

test("without the Seat of one of them the other keeps the label, and no arrow is left", () => {
  const withoutNominee = acting(nominated(), { type: "deleteSeat", seat: "s2" });

  show(withoutNominee);

  expect(pictureOf("Anna")).toHaveTextContent("nominates");
  expect(arrow()).toBeNull();
});

test("during a Vote the discs show hands, then the count by weight or none, and the Role stands at the name", async () => {
  vi.useFakeTimers();
  const game = acting(
    nominated(), annasRole,
    { type: "changeVote", nomination: 0, seat: "s1", raised: true },
    { type: "changeVote", nomination: 0, seat: "s2", raised: true, weight: 3 },
  );
  show(game);
  expect(discOf("Anna")).toHaveTextContent("Tide Reader");
  expect(pictureOf("Anna")).not.toHaveTextContent("Tide Reader");
  expect(votesShown()).toEqual([]);

  await takeStep("Start the vote");
  expect(votesShown()).toEqual([
    "Vote of Anna: hand raised", "Vote of Ben: hand raised", "Vote of Clara: still open",
  ]);
  expect(pictureOf("Anna")).toHaveTextContent("Tide Reader");
  expect(within(pictureOf("Anna").closest("li")!).getAllByText("Tide Reader")).toHaveLength(1);

  await act(() => vi.advanceTimersByTime(5000));
  expect(votesShown()).toEqual([
    "Vote of Anna: hand raised, 1 so far", "Vote of Ben: hand raised", "Vote of Clara: none",
  ]);
  await act(() => vi.advanceTimersByTime(1000));
  expect(votesShown()[1]).toBe("Vote of Ben: hand raised, 4 so far");
  expect(screen.getByRole("heading", { name: "4 of 2" })).toBeVisible();

  await act(() => vi.advanceTimersByTime(250));
  expect(votesShown()).toEqual([]);
  expect(discOf("Anna")).toHaveTextContent("Tide Reader");
  expect(pictureOf("Anna")).not.toHaveTextContent("Tide Reader");
});

test("a click on a disc does nothing during a Vote, while its tip still tells the Role", async () => {
  const user = userEvent.setup();
  show(acting(nominated(), annasRole));
  await takeStep("Start the vote");
  const disc = screen.getByRole("button", { name: /^Vote of Anna/ });

  await user.click(disc);
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.unhover(disc);
  await user.hover(disc);
  const tip = await screen.findByRole("tooltip");
  expect(tip).toHaveTextContent("Tide Reader");

  await takeStep("End the pointer early");
  await user.click(discOf("Anna"));
  expect(screen.getByRole("dialog", { name: "Role of Anna" })).toBeVisible();
});
