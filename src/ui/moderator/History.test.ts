// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { islandPair } from "../../content/testing/islandContent";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { viewFor } from "../../table/playerView";
import { giveSeat } from "../../table/seats";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer, openerNamed } from "../table/drawers.fixtures";
import { openSeatDetails } from "../table/seatMenu.fixtures";
import { renderPlayer } from "../player/playerScreen.fixtures";
import { renderModerator, takeStep } from "./moderatorScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function played(extra: ModeratorAction[] = []): Game {
  const seats = ["Anna", "Ben", "Clara", "Dora"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "changeLife", seat: "s4", life: "pendingDeath" },
    { type: "sendSnapshot", seat: "s1", madeAt: 0 },
    { type: "nextPhase" },
    { type: "changeLife", seat: "s4", life: "dead" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "startVote", pace: 1000, start: 0 },
    { type: "changeVote", nomination: 0, seat: "s3", raised: true, weight: 2 },
    { type: "changeVote", nomination: 0, seat: "s4", raised: true },
    { type: "closeVote" },
    { type: "nominate", nominator: "s3", nominee: "s1" },
    { type: "startVote", pace: 1000, start: 0 },
    { type: "closeVote" },
    { type: "nextPhase" },
    { type: "changeLife", seat: "s4", life: "alive" },
    ...extra,
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

/** What each entry says, the newest first. */
function entries(): (string | undefined)[] {
  const history = within(screen.getByRole("region", { name: "History" }));
  return history.getAllByRole("listitem")
    .map((item) => item.textContent?.replace(/\s+/g, " ").trim());
}

test("the History tells by day and night, newest first, who nominated whom, who voted and what else happened", async () => {
  const storage = emptyGameStorage();
  storage.keepGame(played());
  renderModerator(inMemoryRoom().host(), storage);

  await openDrawer("History");

  const history = within(screen.getByRole("region", { name: "History" }));
  expect(history.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
    "Night 2",
    "Day 1",
    "Night 1",
  ]);
  expect(entries()).toEqual([
    "Dora returned to life.",
    "Clara nominates Anna: 0 votes For: nobody",
    "Anna nominates Ben: 3 votes For: Clara ×2, Dora",
    "Dora died.",
    "Anna received a Snapshot. View Snapshot",
  ]);
});

test("a vote corrected at its Seat reads corrected in the History", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(played());
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("History");

  await openSeatDetails(user, "Anna");
  const vote = within(screen.getByRole("group", { name: "Day 1: Clara nominates Anna" }));
  await user.click(vote.getByRole("checkbox", { name: "Hand raised" }));

  expect(entries()).toContain("Clara nominates Anna: 1 vote For: Anna");

  await user.clear(vote.getByRole("spinbutton", { name: "Weight" }));
  await user.type(vote.getByRole("spinbutton", { name: "Weight" }), "0");
  await user.tab();

  expect(entries()).toContain("Clara nominates Anna: 0 votes For: Anna ×0");
});

test("a Seat deleted or handed over since is still named as it was", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const handedOver = giveSeat(giveSeat(played(), "s2", "Emil"), "s4", "Finn");
  const game = applyModeratorAction(handedOver, { type: "deleteSeat", seat: "s3" }, Math.random);
  storage.keepGame(game);
  renderModerator(inMemoryRoom().host(), storage);

  await openDrawer("History");

  expect(entries()).toEqual([
    "Dora returned to life.",
    "Clara nominates Anna: 0 votes For: nobody",
    "Anna nominates Ben: 3 votes For: Clara ×2, Dora",
    "Dora died.",
    "Anna received a Snapshot. View Snapshot",
  ]);

  await openSeatDetails(user, "Anna");
  expect(screen.getByRole("group", { name: "Day 1: Clara nominates Anna" })).toBeVisible();
});

test("a Player has no History", () => {
  const view = viewFor(played(), "s1", 0);

  renderPlayer({ view });

  expect(screen.queryByRole("button", { name: /^History/ })).toBeNull();
  expect(screen.queryByRole("region", { name: "History" })).toBeNull();
});

test("an opened Snapshot stays open while the History grows", async () => {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(played([{ type: "sendSnapshot", seat: "s2", madeAt: 0 }]));
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("History");

  await user.click(screen.getAllByRole("button", { name: "View Snapshot" })[0]);
  await user.click(screen.getByRole("button", { name: /^Ben/ }));
  await user.click(screen.getByRole("button", { name: "Dead" }));
  await takeStep("Begin Day 2");

  expect(screen.getByText("Ben died.")).toBeInTheDocument();
  const dialog = screen.getByRole("dialog", { name: "Snapshot" });
  expect(within(dialog).getByText(/^As of Night 2, /)).toBeInTheDocument();
});

async function renderWithOpenSnapshot() {
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(played());
  renderModerator(inMemoryRoom().host(), storage);
  await openDrawer("History");
  await user.click(screen.getByRole("button", { name: "View Snapshot" }));
  return user;
}

test("a Snapshot closed after its drawer gives the focus to the tab of that drawer", async () => {
  const user = await renderWithOpenSnapshot();
  await openDrawer("Roles");

  await user.click(screen.getByRole("button", { name: "Close" }));

  expect(openerNamed(/^History/)).toHaveFocus();
});

test("Escape closes the Snapshot wherever the focus is, after a menu opened later, one at a time", async () => {
  const user = await renderWithOpenSnapshot();
  await user.click(screen.getByRole("button", { name: "Menu" }));

  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("dialog", { name: "Snapshot" })).toBeVisible();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
});
