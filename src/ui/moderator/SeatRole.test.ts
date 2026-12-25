// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { beforeEach, expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { emptyGame, type Seat } from "../../table/game";
import { drag } from "../clickBeside.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { discOf } from "../table/disc.fixtures";
import { chooseRole, renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function renderSeats(seats: readonly Seat[], rolesShown = true) {
  const storage = emptyGameStorage();
  storage.keepGame({ ...emptyGame, ...islandPair(), seats: [...seats], rolesShown });
  renderModerator(inMemoryRoom().host(), storage);
  return { user: userEvent.setup(), seatNow: () => storage.game()?.seats[0] };
}

const anna: Seat = {
  id: "s1", playerName: "Anna", trueRole: "muddled-cooper", team: "islanders",
  believedRole: "tide-reader", believedTeam: "islanders",
};

/** Longer than the mouse has to rest and a finger has to press for a tip. */
function pastEveryPause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 500));
}

function pressed(): (string | null)[] {
  return within(screen.getByRole("dialog")).getAllByRole("button", { pressed: true })
    .map((button) => button.getAttribute("aria-label") ?? button.textContent.trim());
}

test("the Moderator chooses, changes and removes both Roles at the disc of a Seat", async () => {
  const { user, seatNow } = renderSeats([{ id: "s1", playerName: "Anna" }]);

  await chooseRole("Anna", "True Role", "Muddled Cooper");
  await chooseRole("Anna", "Believed Role", "Net Mender");
  await chooseRole("Anna", "Believed Role", "Tide Reader");
  expect(seatNow()).toMatchObject({ trueRole: "muddled-cooper", believedRole: "tide-reader" });
  expect(screen.queryByRole("dialog")).toBeNull();

  await user.click(discOf("Anna"));
  expect(screen.getByRole("dialog", { name: "Role of Anna" })).toBeVisible();
  expect(pressed()).toEqual(["True Role", "Muddled Cooper"]);
  await user.click(screen.getByRole("button", { name: "Believed Role" }));
  expect(pressed()).toEqual(["Believed Role", "Tide Reader"]);

  await user.click(screen.getByRole("button", { name: "No Role" }));
  await chooseRole("Anna", "True Role", "No Role");
  expect(seatNow()?.trueRole).toBeUndefined();
  expect(seatNow()?.believedRole).toBeUndefined();
  await user.click(discOf("Anna"));
  expect(pressed()).toEqual(["True Role", "No Role"]);
});

test("the dialog says who learns of a change, which nobody does before the Roles are shown", async () => {
  const { user } = renderSeats([anna], false);

  await user.click(discOf("Anna"));
  expect(screen.getByText("Nobody sees any of this before you show the Roles.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Believed Role" }));
  expect(screen.getByRole("button", { name: "Like the True Role" })).toBeVisible();
  await user.keyboard("{Escape}");
});

test("once the Roles are shown, only a change of the Believed Role reaches the Player", async () => {
  const { user } = renderSeats([anna]);

  await user.click(discOf("Anna"));
  expect(screen.getByText("A change of the True Role stays secret.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Believed Role" }));
  expect(screen.getByText("Anna sees a change at once.")).toBeVisible();
});

test("the search narrows the Roles by name", async () => {
  const { user } = renderSeats([anna]);
  await user.click(discOf("Anna"));
  const dialog = within(screen.getByRole("dialog"));
  const headings = () => dialog.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
  expect(headings()).toEqual(["Resident", "Oddity", "Accomplice", "Ringleader"]);

  expect(dialog.getByRole("searchbox", { name: "Search" })).toHaveFocus();
  await user.keyboard(" LANTERN");
  expect(headings()).toEqual(["Ringleader"]);
  expect(dialog.getByRole("button", { name: "Lantern Thief" })).toBeVisible();
  expect(dialog.queryByRole("button", { name: "Tide Reader" })).toBeNull();

  await user.keyboard("s");
  expect(dialog.getByText("No Role has this name.")).toBeVisible();
});

test("Escape or a click beside the dialog closes it, and the focus returns to the disc", async () => {
  const { user, seatNow } = renderSeats([anna]);

  await user.click(discOf("Anna"));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(discOf("Anna")).toHaveFocus();

  await user.click(discOf("Anna"));
  await user.click(screen.getByRole("heading", { name: "Role of Anna" }));
  const dialog = screen.getByRole("dialog");
  const search = screen.getByRole("searchbox");
  await drag(user, search, dialog);
  expect(dialog).toBeVisible();
  await user.click(dialog);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(discOf("Anna")).toHaveFocus();
  expect(seatNow()).toEqual(anna);
});

test("the second click of a double click on a disc does not close the dialog again", async () => {
  const { user } = renderSeats([anna]);

  await user.click(discOf("Anna"));
  await fireEvent.click(screen.getByRole("dialog"), { detail: 2 });

  expect(screen.getByRole("dialog")).toBeVisible();
});

test("a Private Talk that begins closes the dialog, which would hide who is in it", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame({ ...emptyGame, ...islandPair(), rolesShown: true });
  const room = inMemoryRoom();
  renderModerator(room.host(), storage);
  const ben = playerOf(room.join(), "Ben");
  await user.click(await screen.findByRole("button", { name: "Give Ben a Seat" }));
  await user.click(screen.getByRole("button", { name: "Ben" }));
  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));
  await vi.waitFor(() => expect(get(ben.talks).askedBy).toHaveLength(1));
  await user.click(discOf("Ben"));

  ben.talk({ type: "answer", from: get(ben.talks).askedBy[0], accepted: true });

  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("hovering over a disc tells the Moderator the True Role with Team, Ability and hint", async () => {
  const { user } = renderSeats([{ ...anna, team: "wreckers" }]);

  await user.hover(discOf("Anna"));

  const tip = await screen.findByRole("tooltip");
  expect(tip).toBeVisible();
  expect(discOf("Anna")).toHaveAccessibleDescription(tip.textContent.replace(/\s+/g, " ").trim());
  expect(within(tip).getByText("Muddled Cooper")).toBeVisible();
  expect(within(tip).getByText("Team Wreckers, Oddity")).toBeVisible();
  expect(within(tip).getByText(/^You believe you hold another Role/)).toBeVisible();
  expect(within(tip).getByText(/^Before showing the Roles/)).toBeVisible();

  await user.unhover(discOf("Anna"));
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("the Ability shows on keyboard focus as well, until Escape", async () => {
  const { user } = renderSeats([anna]);

  discOf("Anna").focus();
  expect(await screen.findByRole("tooltip")).toBeVisible();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a long press shows the Ability until the next touch and opens nothing", async () => {
  renderSeats([anna]);
  const disc = discOf("Anna");

  await fireEvent.pointerDown(disc, { pointerType: "touch" });
  const tip = await screen.findByRole("tooltip");
  await fireEvent.pointerUp(disc, { pointerType: "touch" });
  await fireEvent.pointerLeave(disc, { pointerType: "touch" });
  await fireEvent.click(disc, { detail: 1 });
  expect(tip).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();

  await fireEvent.pointerDown(disc, { pointerType: "touch" });
  expect(screen.queryByRole("tooltip")).toBeNull();
  expect(await screen.findByRole("tooltip")).toBeVisible();
  await fireEvent.pointerUp(disc, { pointerType: "touch" });

  await fireEvent.pointerDown(document.body, { pointerType: "touch" });
  expect(screen.queryByRole("tooltip")).toBeNull();

  await fireEvent.pointerDown(disc, { pointerType: "touch" });
  await fireEvent.pointerUp(disc, { pointerType: "touch" });
  await fireEvent.click(disc, { detail: 1 });
  expect(screen.getByRole("dialog")).toBeVisible();
});

test("a disc without a Role has no tip, and a long press on it is a click", async () => {
  renderSeats([{ id: "s1", playerName: "Anna" }]);

  await fireEvent.pointerDown(discOf("Anna"), { pointerType: "touch" });
  await pastEveryPause();
  await fireEvent.pointerUp(discOf("Anna"), { pointerType: "touch" });
  await fireEvent.click(discOf("Anna"), { detail: 1 });

  expect(screen.getByRole("dialog")).toBeVisible();
});

test("no tip opens by itself once a Role is dealt to a disc the mouse rests on", async () => {
  const { user, seatNow } = renderSeats([{ id: "s1", playerName: "Anna" }], false);
  await openDrawer("Deal");
  await user.hover(discOf("Anna"));
  await pastEveryPause();

  await fireEvent.click(screen.getByRole("button", { name: "One more Tide Reader" }));
  await takeStep("Deal the Roles");

  expect(seatNow()?.trueRole).toBe("tide-reader");
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a Role in the dialog tells its Ability as well", async () => {
  const { user } = renderSeats([anna]);
  await user.click(discOf("Anna"));

  await user.hover(screen.getByRole("button", { name: "Lantern Thief" }));

  const tip = await screen.findByRole("tooltip");
  expect(within(tip).getByText("Team Wreckers, Ringleader")).toBeVisible();
  expect(within(tip).getByText("Each night, choose a person: they die.")).toBeVisible();
});
