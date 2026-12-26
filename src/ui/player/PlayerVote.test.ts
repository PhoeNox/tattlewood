// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { applyPlayerAction, type PlayerAction } from "../../table/playerAction";
import { seenFrom } from "../../table/viewAt.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** Where the button for the vote stands, unlike the one to ask to speak. */
const inMiddle = () => within(screen.getByRole("main"));

/** In the first Nomination. */
const raising: PlayerAction = { type: "raiseHand", raised: true, attempt: 1 };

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
  const { rerender } = renderPlayer({ view: seenFrom(game, "s1", 0), onact });
  expect(screen.getByRole("heading", { name: "0 of 1" })).toBeVisible();
  expect(screen.getByText("Anna nominates Ben")).toBeVisible();
  expect(screen.getByText("Day 1")).toBeVisible();

  await user.click(inMiddle().getByRole("button", { name: "Raise hand" }));
  await rerender({ view: seenFrom(game, "s1", 0) });

  expect(acted).toEqual([raising]);
  expect(screen.getByRole("heading", { name: "1 of 1" })).toBeVisible();
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats[0]).toHaveTextContent("hand raised");
  expect(seats[1]).not.toHaveTextContent("hand raised");
  expect(inMiddle().getByRole("button", { name: "Lower hand" })).toBeVisible();
});

test("a dead Player raises a hand only with a last vote left, which everyone sees", async () => {
  const game = votingGame();
  const spent = applyModeratorAction(
    game,
    { type: "changeLastVote", seat: "s3", spent: true },
    Math.random,
  );
  const raised = applyPlayerAction(game, "s3", raising, 0);
  const takenWhileRaised = { ...raised, seats: spent.seats };
  const { rerender } = renderPlayer({ view: seenFrom(game, "s3", 0) });
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats.map((seat) => seat.textContent?.includes("has a vote")))
    .toEqual([false, false, true]);
  expect(inMiddle().getByRole("button", { name: "Raise hand" })).toBeVisible();

  await rerender({ view: seenFrom(takenWhileRaised, "s3", 0) });
  expect(inMiddle().getByRole("button", { name: "Lower hand" })).toBeVisible();

  await rerender({ view: seenFrom(spent, "s3", 0) });

  expect(seats[2]).not.toHaveTextContent("has a vote");
  expect(inMiddle().queryByRole("button", { name: "Raise hand" })).toBeNull();
  expect(screen.getByText("You do not vote.")).toBeVisible();
});

test("a Player sees the result and the standing of the day, also during the next vote", async () => {
  const raised = applyPlayerAction(votingGame(), "s1", raising, 0);
  const actions: ModeratorAction[] = [
    { type: "closeVote" },
    { type: "nominate", nominator: "s2", nominee: "s3" },
    { type: "startVote", pace: 1000, start: 0 },
    { type: "closeVote" },
  ];
  const [closed, , votingAgain, closedAgain] = actions.reduce<Game[]>((games, action) => {
    const next = applyModeratorAction(games.at(-1) ?? raised, action, Math.random);
    return [...games, next];
  }, []);
  const standing = () => screen.getByText(/leads|Tie/).closest("p");
  const { rerender } = renderPlayer({ view: seenFrom(raised, "s1", 0) });
  expect(screen.queryByText(/leads/)).toBeNull();

  await rerender({ view: seenFrom(closed, "s1", 0) });
  expect(screen.getByRole("heading", { name: "1 of 1" })).toBeVisible();
  expect(standing()).toHaveTextContent("Ben leads with 1 vote. 1 vote needed. That is enough.");

  await rerender({ view: seenFrom(votingAgain, "s1", 0) });
  expect(inMiddle().getByRole("button", { name: "Raise hand" })).toBeVisible();
  expect(standing()).toHaveTextContent("Ben leads with 1 vote.");

  const change = { type: "changeVote", nomination: 1, seat: "s2", raised: true } as const;
  const tie = applyModeratorAction(closedAgain, change, Math.random);
  await rerender({ view: seenFrom(tie, "s1", 0) });
  expect(standing()).toHaveTextContent("Tie with 1 vote: Ben and Clara.");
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
  const raised = applyPlayerAction(votingInTurn(), "s1", raising, 0);

  renderPlayer({ view: seenFrom(raised, "s1", 4000) });

  expect(screen.getByRole("status", { name: "Pointer" })).toHaveTextContent("Pointer at Anna");
  expect(inMiddle().queryByRole("button", { name: "Lower hand" })).toBeNull();
  expect(screen.getByText("Your vote stands: hand raised.")).toBeVisible();
});
