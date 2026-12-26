// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import type { Game } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { currentLanguage } from "../currentLanguage.svelte";
import { openSeatDetails, openSeatMenu, pictureOf, shownMenu } from "../table/seatMenu.fixtures";
import { nominated, renderModerator } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** By day, after a vote on Ben. */
function voted(): Game {
  const voting = applyModeratorAction(
    nominated(), { type: "startVote", pace: 1000, start: 0 }, Math.random,
  );
  return applyModeratorAction(voting, { type: "closeVote" }, Math.random);
}

function showTable() {
  const storage = emptyGameStorage();
  storage.keepGame(voted());
  renderModerator(inMemoryRoom().host(), storage);
  const votesOfClara = () => storage.game()?.nominations[0].votes
    .filter(({ seat }) => seat === "s3");
  return { user: userEvent.setup(), storage, votesOfClara };
}

test("a click on a picture opens and closes the menu of its Seat, one at a time", async () => {
  const { user } = showTable();

  await user.click(pictureOf("Anna"));
  expect(pictureOf("Anna")).toHaveAttribute("aria-expanded", "true");
  expect(shownMenu("Anna")).toBeVisible();

  await user.click(pictureOf("Ben"));
  expect(shownMenu("Anna")).toBeUndefined();
  expect(shownMenu("Ben")).toBeVisible();

  await user.click(pictureOf("Ben"));
  expect(shownMenu("Ben")).toBeUndefined();
  expect(pictureOf("Ben")).toHaveAttribute("aria-expanded", "false");
});

test("the arrow keys move in the menu, and Escape gives the focus back to the picture", async () => {
  const { user } = showTable();
  pictureOf("Ben").focus();

  await user.keyboard("{Enter}");
  const menu = await openSeatMenu(user, "Ben");
  const [first, second, ...others] = menu.getAllByRole("button");
  expect(first).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(second).toHaveFocus();
  await user.keyboard("{ArrowUp}{ArrowUp}");
  expect(others.at(-1)).toHaveFocus();
  expect(others.at(-1)).toHaveAccessibleName("More");

  await user.keyboard("{Enter}");
  expect(menu.getByRole("button", { name: "Back" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(menu.getByRole("button", { name: "More" })).toHaveFocus();

  await user.keyboard("{Escape}");
  expect(shownMenu("Ben")).toBeUndefined();
  expect(pictureOf("Ben")).toHaveFocus();
});

test("a vote of a closed Nomination is corrected in the menu, but not by the arrow keys", async () => {
  const { user, storage, votesOfClara } = showTable();
  expect(storage.game()?.nominations[0].state).toBe("closed");
  const menu = await openSeatDetails(user, "Clara");

  await user.click(menu.getByRole("checkbox", { name: "Hand raised" }));
  await user.keyboard("{ArrowDown}");
  const weight = menu.getByRole("spinbutton", { name: "Weight" });
  expect(weight).toHaveFocus();
  await user.keyboard("{ArrowUp}{ArrowDown}");
  expect(weight).toHaveValue(1);
  await user.clear(weight);
  await user.keyboard("3{Escape}");

  expect(shownMenu("Clara")).toBeUndefined();
  expect(votesOfClara()).toMatchObject([{ weight: 3 }]);
});
