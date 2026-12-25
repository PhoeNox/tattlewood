// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { tick } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import type { Game } from "../../table/game";
import { applyModeratorAction } from "../../table/moderatorAction";
import { drag } from "../clickBeside.fixtures";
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

function showTable(game = voted()) {
  const storage = emptyGameStorage();
  storage.keepGame(game);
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

/** Not the button takes the focus there, but whatever is around it and can have it. */
async function clickAsInSafari(button: HTMLElement) {
  const around = button.parentElement!.closest<HTMLElement>("[tabindex]");
  if (around === null) (document.activeElement as HTMLElement).blur();
  else around.focus();
  await tick();
  await fireEvent.click(button);
}

test("a click on a picture that does not take the focus by itself opens and closes the menu as well", async () => {
  const { user } = showTable();

  await clickAsInSafari(pictureOf("Anna"));
  expect(shownMenu("Anna")).toBeVisible();
  await clickAsInSafari(pictureOf("Anna"));
  expect(shownMenu("Anna")).toBeUndefined();
  expect(pictureOf("Anna")).toHaveFocus();

  const menu = await openSeatDetails(user, "Anna");
  await user.click(menu.getByRole("button", { name: "Delete Seat" }));
  expect(screen.getByRole("list", { name: "Seats" })).toHaveFocus();
  await clickAsInSafari(pictureOf("Ben"));
  await clickAsInSafari(pictureOf("Ben"));
  expect(shownMenu("Ben")).toBeUndefined();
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

test("a click beside the menu closes it, and the focus returns to the picture", async () => {
  const { user } = showTable();
  await openSeatMenu(user, "Ben");

  const title = screen.getByRole("heading", { name: "Ben" });
  const beside = pictureOf("Anna");
  await user.click(title);
  await drag(user, title, beside);
  expect(shownMenu("Ben")).toBeVisible();
  await user.click(document.body);

  expect(shownMenu("Ben")).toBeUndefined();
  expect(pictureOf("Ben")).toHaveFocus();
});

test("the menu goes with its Seat as that moves, and gives the focus to the circle once it is deleted", async () => {
  const { user } = showTable();
  const menu = await openSeatDetails(user, "Ben");

  const move = menu.getByRole("button", { name: "Move clockwise" });
  await user.click(move);
  expect(move).toHaveFocus();
  expect(shownMenu("Ben")).toBeVisible();

  await user.click(menu.getByRole("button", { name: "Delete Seat" }));
  expect(shownMenu("Ben")).toBeUndefined();
  expect(screen.getByRole("list", { name: "Seats" })).toHaveFocus();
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

test("the question before a Snapshot begins at the safe answer, and a stray Enter then does nothing", async () => {
  const { user, storage } = showTable();
  const menu = await openSeatDetails(user, "Ben");

  await user.click(menu.getByRole("button", { name: "Send Snapshot" }));
  expect(menu.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await user.keyboard("{Enter}{Enter}");

  expect(menu.getByRole("button", { name: "Send Snapshot" })).toBeVisible();
  expect(shownMenu("Ben")).toHaveFocus();
  expect(storage.game()?.seats).toHaveLength(3);
});

test("a Seat on its own is not offered to move", async () => {
  const { seats, ...game } = voted();
  const { user } = showTable({ ...game, seats: seats.slice(0, 1) });

  const menu = await openSeatDetails(user, "Anna");

  expect(menu.getByRole("button", { name: "Delete Seat" })).toBeVisible();
  expect(menu.queryByRole("button", { name: /^Move/ })).toBeNull();
});
