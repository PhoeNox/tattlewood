// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { tick } from "svelte";
import { beforeEach, expect, test, vi } from "vitest";
import { islandPair } from "../../content/testing/islandContent";
import { chooseGame } from "../../table/chooseGame";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { newGame } from "../../table/newGame";
import { viewFor } from "../../table/playerView";
import { noNotes } from "../../table/privateNotes";
import { viewAt } from "../../table/viewAt";
import { currentLanguage } from "../currentLanguage.svelte";
import { discOf } from "../table/disc.fixtures";
import { openDrawer } from "../table/drawers.fixtures";
import { renderNoting, renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

function islandGame(rolesShown: boolean): Game {
  const seats = [
    {
      id: "s1",
      playerName: "Anna",
      trueRole: "muddled-cooper",
      team: "islanders",
      believedRole: "tide-reader",
      believedTeam: "wreckers",
    },
    { id: "s2", playerName: "Ben", trueRole: "lantern-thief", team: "wreckers" },
  ];
  return { ...emptyGame, ...islandPair(), seats, rolesShown };
}

function seatOf(playerName: string): HTMLElement {
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  return seats.find((seat) => within(seat).queryByText(playerName) !== null)!;
}

test("a Player sees their Believed Role and their Believed Team on their disc", () => {
  const view = viewFor(islandGame(true), "s1", 0);

  renderPlayer({ view });

  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Tide Reader, Wreckers");
  const seats = within(screen.getByRole("list", { name: "Seats" }));
  expect(seats.getByText("Tide Reader")).toBeVisible();
  expect(seats.queryByText(/Muddled Cooper|Lantern Thief/)).toBeNull();
  const teams = seats.getAllByRole("img", { name: /Wreckers|Islanders/ });
  expect(teams.map((team) => team.getAttribute("aria-label"))).toEqual(["Wreckers"]);
});

test("a disc tells a Player their own Role as told to them, their Guess, and nothing else", async () => {
  const user = userEvent.setup();
  const seats = [...islandGame(true).seats, { id: "s3", playerName: "Clara", trueRole: "false-pilot" }];
  const view = viewFor({ ...islandGame(true), seats }, "s1", 0);
  renderPlayer({ view, notes: { ...noNotes, guesses: { s2: "net-mender" } } });

  await user.hover(discOf("Anna"));
  const own = within(await screen.findByRole("tooltip"));
  expect(own.getByText("Tide Reader")).toBeVisible();
  expect(own.getByText("Team Wreckers, Resident")).toBeVisible();
  expect(own.getByText("On the first night you learn one Role that is in play.")).toBeVisible();
  await user.unhover(discOf("Anna"));

  await user.hover(discOf("Ben"));
  const guessed = within(await screen.findByRole("tooltip"));
  expect(guessed.getByText("Net Mender")).toBeVisible();
  expect(guessed.getByText("Your Guess")).toBeVisible();
  expect(guessed.getByText("Team Islanders, Resident")).toBeVisible();
  await user.unhover(discOf("Ben"));

  expect(discOf("Clara")).toHaveAccessibleName("Role of Clara");
  discOf("Clara").focus();
  await tick();
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a Player whose Seat got no Role is told so once the Roles are shown", () => {
  const view = viewFor({ ...islandGame(true), seats: [{ id: "s1", playerName: "Anna" }] }, "s1", 0);

  renderPlayer({ view });

  expect(within(seatOf("Anna")).getByText("No Role")).toBeVisible();
  expect(screen.queryByText("The game begins soon")).toBeNull();
});

/** What a tip names, from the top. */
function namedIn(tip: HTMLElement): string[] {
  const names = /^(Tide Reader|No Role|Net Mender|Your Role|Your Bluff)$/;
  return within(tip).getAllByText(names).map((element) => element.textContent);
}

test("a Player notes a Bluff on their own disc, which then tells their real Role first", async () => {
  const user = userEvent.setup();
  renderNoting(viewFor(islandGame(true), "s1", 0));

  await user.click(discOf("Anna"));
  const dialog = within(screen.getByRole("dialog", { name: "What do you pretend to be?" }));
  expect(dialog.getByRole("button", { name: "No Bluff", pressed: true })).toBeVisible();
  await user.click(dialog.getByRole("button", { name: "Net Mender" }));

  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Net Mender, Bluff, Islanders");
  const disc = within(discOf("Anna"));
  expect(disc.getByText("Net Mender")).toBeVisible();
  expect(disc.getByText("Bluff")).toBeVisible();
  await user.hover(discOf("Anna"));
  const tip = await screen.findByRole("tooltip");
  expect(namedIn(tip)).toEqual(["Tide Reader", "Your Role", "Net Mender", "Your Bluff"]);
});

test.each(["Tide Reader", "No Bluff"])(
  "choosing %s on the own disc takes the Bluff away", async (choice) => {
    const user = userEvent.setup();
    const { noted } = renderNoting(viewFor(islandGame(true), "s1", 0));
    const choose = async (name: string) => {
      await user.click(discOf("Anna"));
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
    };
    await choose("Net Mender");

    await choose(choice);

    expect(noted().bluffs).toEqual({});
    expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Tide Reader, Wreckers");
    expect(within(seatOf("Anna")).queryByText("Bluff")).toBeNull();
  },
);

test("with a Bluff, a Player told a Team but no Role still finds both told first", async () => {
  const user = userEvent.setup();
  const seats = [{ id: "s1", playerName: "Anna", believedTeam: "wreckers" }];
  const view = viewFor({ ...islandGame(true), seats }, "s1", 0);
  renderPlayer({ view, notes: { ...noNotes, bluffs: { s1: "net-mender" } } });

  await user.hover(discOf("Anna"));

  const tip = await screen.findByRole("tooltip");
  expect(namedIn(tip)).toEqual(["No Role", "Your Role", "Net Mender", "Your Bluff"]);
  expect(within(tip).getByText("Team Wreckers")).toBeVisible();
});

test("under a Bluff the name of a Player tells their real Role, also a changed one", async () => {
  const game = islandGame(true);
  const notes = { ...noNotes, bluffs: { s1: "net-mender" } };
  const { rerender } = renderPlayer({ view: viewFor(game, "s1", 0), notes });
  const picture = () => within(seatOf("Anna")).getByRole("button", { name: /^Anna/ });
  expect(within(picture()).getByText("Tide Reader")).toBeVisible();

  const [anna, ben] = game.seats;
  const seats = [{ ...anna, believedRole: "goat-keeper" }, ben];
  await rerender({ view: viewFor({ ...game, seats }, "s1", 0) });

  expect(within(picture()).getByText("Goat Keeper")).toBeVisible();
  expect(within(discOf("Anna")).getByText("Net Mender")).toBeVisible();
});

test("a Bluff that is the Role the Player was told they hold is none", async () => {
  const user = userEvent.setup();
  const view = viewFor(islandGame(true), "s1", 0);
  renderPlayer({ view, notes: { ...noNotes, bluffs: { s1: "tide-reader" } } });

  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Tide Reader, Wreckers");
  await user.hover(discOf("Anna"));
  const tip = await screen.findByRole("tooltip");
  expect(namedIn(tip)).toEqual(["Tide Reader"]);
  await user.click(discOf("Anna"));
  expect(screen.getByRole("button", { name: "No Bluff", pressed: true })).toBeVisible();
});

test("the Bluff of one Seat does not show on the disc of another", async () => {
  const user = userEvent.setup();
  const { rerender } = renderNoting(viewFor(islandGame(true), "s1", 0));
  await user.click(discOf("Anna"));
  await user.click(screen.getByRole("button", { name: "Net Mender" }));

  await rerender({ view: viewFor(islandGame(true), "s2", 0) });

  expect(discOf("Ben")).toHaveAccessibleName("Role of Ben: No Role");
});

/** The dialogs a Player opens at another Seat, each with the field that is typed in. */
const dialogsAtBen = [
  {
    dialogName: "choice of a Guess",
    opener: () => discOf("Ben"),
    field: { role: "searchbox", name: "Search" },
  },
  {
    dialogName: "dialog for a short note",
    opener: () => screen.getByRole("button", { name: "Add a note for Ben" }),
    field: { role: "textbox", name: "New note" },
  },
];

test.each(dialogsAtBen)(
  "no $dialogName opens by itself in the game after a cleared one", async ({ opener }) => {
    const user = userEvent.setup();
    const game = islandGame(true);
    const { rerender } = renderPlayer({ view: viewFor(game, "s1", 0) });
    await user.click(opener());

    const cleared = newGame(game);
    await rerender({ view: viewFor(cleared, "s1", 0) });
    const next = chooseGame(cleared, { type: "chooseGame", ...islandPair() });
    await rerender({ view: viewFor(next, "s1", 0) });

    expect(screen.queryByRole("dialog")).toBeNull();
  },
);

test.each(dialogsAtBen)(
  "the $dialogName offers the hand button while the Vote takes hands", async ({ opener, field }) => {
    const user = userEvent.setup();
    const game: Game = { ...islandGame(true), phase: { kind: "day", number: 1 } };
    const onact = vi.fn();
    const seen = (now: number, of: Game) => viewAt(viewFor(of, "s1", now), now);
    const act = (before: Game, action: ModeratorAction) =>
      applyModeratorAction(before, action, Math.random);
    const { rerender } = renderPlayer({ view: seen(0, game), onact });
    await user.click(opener());
    await user.keyboard("lan");
    const dialog = within(screen.getByRole("dialog"));

    const nominated = act(game, { type: "nominate", nominator: "s1", nominee: "s2" });
    await rerender({ view: seen(0, nominated) });
    expect(dialog.queryByRole("button", { name: "Raise hand" })).toBeNull();

    const voting = act(nominated, { type: "startVote", pace: 1000, start: 0 });
    await rerender({ view: seen(0, voting) });
    await user.click(dialog.getByRole("button", { name: "Raise hand" }));

    const attempt = voting.voteAttempt;
    expect(onact).toHaveBeenCalledExactlyOnceWith({ type: "raiseHand", raised: true, attempt });
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(dialog.getByRole(field.role, { name: field.name })).toHaveValue("lan");

    await rerender({ view: seen(60_000, voting) });
    expect(dialog.getByText("Your vote stands: hand not raised.")).toBeVisible();
  },
);

test("at the end a Player sees the winner and, once shown, every Role and Team", async () => {
  const ended: Game = { ...islandGame(true), winner: "wreckers" };

  const notes = { ...noNotes, guesses: { s1: "net-mender" }, bluffs: { s2: "goat-keeper" } };
  const { rerender } = renderPlayer({ view: viewFor(ended, "s2", 0), notes });

  expect(screen.getByText("Team Wreckers wins")).toBeVisible();
  expect(within(seatOf("Anna")).queryByText(/Muddled Cooper|Tide Reader|Islanders/)).toBeNull();

  await rerender({ view: viewFor({ ...ended, everythingRevealed: true }, "s2", 0) });

  const anna = within(seatOf("Anna"));
  expect(anna.getByText("Muddled Cooper")).toBeVisible();
  expect(anna.getByText("believes Tide Reader")).toBeVisible();
  expect(anna.getByText("Islanders")).toBeVisible();
  const ben = within(seatOf("Ben"));
  expect(ben.getByText("Lantern Thief")).toBeVisible();
  expect(ben.queryByText(/believes/)).toBeNull();
  expect(ben.getByText("Wreckers")).toBeVisible();
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  expect(circle.queryByText(/Net Mender|Goat Keeper|Bluff/)).toBeNull();
});

test("a Player looks up every Role of the Role Set by Role Type", async () => {
  const view = viewFor(islandGame(false), "s1", 0);

  renderPlayer({ view });
  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna");
  await openDrawer("Roles");

  const allRoles = within(screen.getByRole("region", { name: "All Roles" }));
  const roleTypes = allRoles.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(roleTypes).toEqual([
    "Resident Islanders",
    "Oddity Islanders",
    "Accomplice Wreckers",
    "Ringleader Wreckers",
  ]);
  expect(allRoles.getAllByRole("listitem")).toHaveLength(8);
  expect(allRoles.getByText("Muddled Cooper")).toBeVisible();
  expect(screen.queryByText(/Before showing the Roles/)).toBeNull();
  expect(allRoles.queryByText("Your Role")).toBeNull();
});

test("among all Roles a Player finds their own one marked, not their Bluff", async () => {
  const view = viewFor(islandGame(true), "s1", 0);

  renderPlayer({ view, notes: { ...noNotes, bluffs: { s1: "net-mender" } } });
  await openDrawer("Roles");

  const allRoles = within(screen.getByRole("region", { name: "All Roles" }));
  const own = allRoles.getAllByRole("listitem")
    .filter((role) => within(role).queryByText("Your Role") !== null);
  expect(own).toHaveLength(1);
  expect(within(own[0]).getByText("Tide Reader")).toBeVisible();
});
