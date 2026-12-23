// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { applyPlayerAction, type PlayerAction } from "../../table/playerAction";
import { viewFor } from "../../table/playerView";
import { currentLanguage } from "../currentLanguage.svelte";
import { seatPlace } from "../table/circleLayout";
import { nominationTexts } from "../table/nominationTexts";
import { besidesView } from "./playerScreen.fixtures";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

function nominatedGame(): Game {
  const seats = [
    { id: "s1", playerName: "Anna" },
    { id: "s2", playerName: "Ben" },
    { id: "s3", playerName: "Clara" },
  ];
  const { rulebook, roleSet } = islandPair();
  const actions: ModeratorAction[] = [
    { type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet },
    { type: "changeLife", seat: "s3", life: "dead" },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

function votingGame(): Game {
  const start: ModeratorAction = { type: "startVote", pace: 1000, start: 0 };
  return applyModeratorAction(nominatedGame(), start, Math.random);
}

test("a Player raises their hand and sees the hands, the count and the votes needed", async () => {
  const user = userEvent.setup();
  let game = votingGame();
  const acted: PlayerAction[] = [];
  const onact = (action: PlayerAction) => {
    acted.push(action);
    game = applyPlayerAction(game, "s1", action, 0);
  };
  const props = { ...besidesView, onact };
  const { rerender } = render(PlayerScreen, { view: viewFor(game, "s1", 0), ...props });
  expect(screen.getByRole("heading", { name: "0 of 1" })).toBeVisible();
  expect(screen.getByText("Anna nominates Ben")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Raise hand" }));
  await rerender({ view: viewFor(game, "s1", 0), ...props });

  expect(acted).toEqual([{ type: "raiseHand", raised: true }]);
  expect(screen.getByRole("heading", { name: "1 of 1" })).toBeVisible();
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats[0]).toHaveTextContent("hand raised");
  expect(seats[1]).not.toHaveTextContent("hand raised");
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();
});

test("before the vote a Player raises their hand and sees the votes needed, but no count", async () => {
  const user = userEvent.setup();
  let game = nominatedGame();
  const onact = (action: PlayerAction) => (game = applyPlayerAction(game, "s1", action, 0));
  const props = { ...besidesView, onact };
  const { rerender } = render(PlayerScreen, { view: viewFor(game, "s1", 0), ...props });

  await user.click(screen.getByRole("button", { name: "Raise hand" }));
  await rerender({ view: viewFor(game, "s1", 0), ...props });

  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats[0]).toHaveTextContent("hand raised");
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "1 vote needed" })).toBeVisible();
  expect(screen.queryByText(/ of 1/)).toBeNull();
});

test("a dead Player raises a hand only with a last vote left, which everyone sees", async () => {
  const game = votingGame();
  const spent = applyModeratorAction(
    game,
    { type: "changeLastVote", seat: "s3", spent: true },
    Math.random,
  );
  const raised = applyPlayerAction(game, "s3", { type: "raiseHand", raised: true }, 0);
  const takenWhileRaised = { ...raised, seats: spent.seats };
  const { rerender } = render(PlayerScreen, { view: viewFor(game, "s3", 0), ...besidesView });
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats.map((seat) => seat.textContent?.includes("has a vote"))).toEqual([false, false, true]);
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeVisible();

  await rerender({ view: viewFor(takenWhileRaised, "s3", 0), ...besidesView });
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();

  await rerender({ view: viewFor(spent, "s3", 0), ...besidesView });

  expect(seats[2]).not.toHaveTextContent("has a vote");
  expect(screen.queryByRole("button", { name: "Raise hand" })).toBeNull();
  expect(screen.getByText("You do not vote.")).toBeVisible();
});

test("two quick clicks raise the hand and lower it again", async () => {
  const user = userEvent.setup();
  let game = votingGame();
  const acted: PlayerAction[] = [];
  const onact = (action: PlayerAction) => {
    acted.push(action);
    game = applyPlayerAction(game, "s1", action, 0);
    void rerender({ view: viewFor(game, "s1", 0) });
  };
  const view = viewFor(game, "s1", 0);
  const { rerender } = render(PlayerScreen, { view, ...besidesView, onact });

  await user.dblClick(screen.getByRole("button", { name: "Raise hand" }));

  expect(acted).toEqual([
    { type: "raiseHand", raised: true },
    { type: "raiseHand", raised: false },
  ]);
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeVisible();
});

test("a key held down on the hand button clicks once, and every separate key press counts", async () => {
  const user = userEvent.setup();
  let game = votingGame();
  const acted: PlayerAction[] = [];
  const onact = (action: PlayerAction) => {
    acted.push(action);
    game = applyPlayerAction(game, "s1", action, 0);
    void rerender({ view: viewFor(game, "s1", 0) });
  };
  const view = viewFor(game, "s1", 0);
  const { rerender } = render(PlayerScreen, { view, ...besidesView, onact });
  screen.getByRole("button", { name: "Raise hand" }).focus();

  await user.keyboard("{Enter>5/}");
  expect(acted).toEqual([{ type: "raiseHand", raised: true }]);
  await user.keyboard("{Enter}{Enter}");

  expect(acted.slice(1)).toEqual([
    { type: "raiseHand", raised: false },
    { type: "raiseHand", raised: true },
  ]);
});

test("a double click elsewhere on the screen of a Player counts only once", async () => {
  const user = userEvent.setup();
  let clicks = 0;
  render(PlayerScreen, { view: viewFor(votingGame(), "s1", 0), ...besidesView });
  const circle = within(screen.getByRole("list", { name: "Seats" }));
  const [seat] = circle.getAllByRole("button");
  seat.addEventListener("click", () => (clicks += 1));

  await user.dblClick(seat);

  expect(clicks).toBe(1);
});

test.each([
  ["de", "Dein Klick kam zu spät."],
  ["en", "Your click came too late."],
] as const)("a Player whose click came too late reads so in the language %s", async (language, text) => {
  currentLanguage.choose(language);
  const view = viewFor(votingGame(), "s1", 0);
  const { rerender } = render(PlayerScreen, { view, ...besidesView });
  expect(screen.queryByText(text)).toBeNull();

  await rerender({ clickCameTooLate: true });

  expect(screen.getByText(text)).toBeVisible();
});

/** Clara is nominated, so the Pointer reaches Anna 4 seconds after the start and then Ben. */
function votingInTurn(): Game {
  const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const actions: ModeratorAction[] = [
    { type: "chooseGame", ...islandPair() },
    { type: "showRoles" },
    { type: "nextPhase" },
    { type: "nominate", nominator: "s2", nominee: "s3" },
    { type: "startVote", pace: 1000, start: 0 },
  ];
  return actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random),
    { ...emptyGame, seats } as Game,
  );
}

test("in a vote in turn a Player sees where the pointer is and that their vote stands", () => {
  const raised = applyPlayerAction(votingInTurn(), "s1", { type: "raiseHand", raised: true }, 0);

  render(PlayerScreen, { view: viewFor(raised, "s1", 4000), ...besidesView });

  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent("Pointer at Anna");
  expect(screen.queryByRole("button", { name: "Lower hand" })).toBeNull();
  expect(screen.getByText("Your vote stands: hand raised.")).toBeVisible();
});

test("with reduced motion the Pointer jumps to the Seat it has reached, without an animation", async () => {
  const animate = vi.fn<Element["animate"]>();
  Element.prototype.animate = animate;
  onTestFinished(() => void Reflect.deleteProperty(Element.prototype, "animate"));
  const game = votingInTurn();
  const { container, rerender } = render(PlayerScreen, {
    view: viewFor(game, "s1", 3999), ...besidesView,
  });
  const pointer = container.querySelector<HTMLElement>(".table > div[aria-hidden]")!;
  const standsAt = (seat: number) => {
    const { left, top, angle } = seatPlace(seat, 3).pointer;
    return { left: `${left}%`, top: `${top}%`, rotate: `${angle}deg` };
  };
  expect(pointer).toHaveStyle(standsAt(2));

  await rerender({ view: viewFor(game, "s1", 4000) });

  expect(pointer).toHaveStyle(standsAt(0));
  expect(animate).not.toHaveBeenCalled();
});

test.each([["de", "Los"], ["en", "Go"]] as const)(
  "in the language %s a Player sees 3, 2, 1 and %s before the first Seat is reached, and can raise the hand",
  async (language, go) => {
    currentLanguage.choose(language);
    const game = votingInTurn();
    const { rerender } = render(PlayerScreen, { view: viewFor(game, "s1", 0), ...besidesView });
    const texts = nominationTexts;

    for (const [now, countdown] of [[0, "3"], [1000, "2"], [2000, "1"], [3000, go]] as const) {
      await rerender({ view: viewFor(game, "s1", now) });
      expect(screen.getByRole("heading", { name: countdown })).toBeVisible();
      expect(screen.queryByRole("heading", { name: texts.votesOfNeeded[language](0, 2) })).toBeNull();
      expect(screen.getByRole("button", { name: texts.raiseHand[language] })).toBeVisible();
      expect(screen.getByText(texts.pointerAt[language]("Clara"))).toBeVisible();
    }

    await rerender({ view: viewFor(game, "s1", 4000) });
    expect(screen.queryByRole("heading", { name: go })).toBeNull();
    expect(screen.getByRole("heading", { name: texts.votesOfNeeded[language](0, 2) })).toBeVisible();
  },
);

test("a winner entered during a vote takes its place in the centre of the table", () => {
  const chooseWinner: ModeratorAction = { type: "chooseWinner", team: "islanders" };
  const won = applyModeratorAction(votingGame(), chooseWinner, Math.random);
  const view = viewFor(won, "s1", 0);

  render(PlayerScreen, { view, ...besidesView });

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "0 of 1" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Raise hand" })).toBeNull();
});
