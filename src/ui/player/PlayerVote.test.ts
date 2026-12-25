// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../../content/testing/islandContent";
import { emptyGame, type Game } from "../../table/game";
import { applyModeratorAction, type ModeratorAction } from "../../table/moderatorAction";
import { noNotes } from "../../table/privateNotes";
import { applyPlayerAction, type PlayerAction } from "../../table/playerAction";
import { seenFrom } from "../../table/viewAt.fixtures";
import { stubAnimate } from "../animate.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderedPlaces } from "../table/circleLayout.fixtures";
import { discOf, votesShown } from "../table/disc.fixtures";
import { nominationTexts } from "../table/nominationTexts";
import { pictureOf } from "../table/seatMenu.fixtures";
import { renderPlayer } from "./playerScreen.fixtures";

beforeEach(() => currentLanguage.choose("en"));

/** In the first Nomination. */
const raising: PlayerAction = { type: "raiseHand", raised: true, attempt: 1 };
const lowering: PlayerAction = { ...raising, raised: false };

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

  await user.click(screen.getByRole("button", { name: "Raise hand" }));
  await rerender({ view: seenFrom(game, "s1", 0) });

  expect(acted).toEqual([raising]);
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
  const { rerender } = renderPlayer({ view: seenFrom(game, "s1", 0), onact });

  await user.click(screen.getByRole("button", { name: "Raise hand" }));
  await rerender({ view: seenFrom(game, "s1", 0) });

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
  const raised = applyPlayerAction(game, "s3", raising, 0);
  const takenWhileRaised = { ...raised, seats: spent.seats };
  const { rerender } = renderPlayer({ view: seenFrom(game, "s3", 0) });
  const seats = within(screen.getByRole("list", { name: "Seats" })).getAllByRole("listitem");
  expect(seats.map((seat) => seat.textContent?.includes("has a vote"))).toEqual([false, false, true]);
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeVisible();

  await rerender({ view: seenFrom(takenWhileRaised, "s3", 0) });
  expect(screen.getByRole("button", { name: "Lower hand" })).toBeVisible();

  await rerender({ view: seenFrom(spent, "s3", 0) });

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
    void rerender({ view: seenFrom(game, "s1", 0) });
  };
  const view = seenFrom(game, "s1", 0);
  const { rerender } = renderPlayer({ view, onact });

  await user.dblClick(screen.getByRole("button", { name: "Raise hand" }));

  expect(acted).toEqual([raising, lowering]);
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeVisible();
});

test("a key held down on the hand button clicks once, and every separate key press counts", async () => {
  const user = userEvent.setup();
  let game = votingGame();
  const acted: PlayerAction[] = [];
  const onact = (action: PlayerAction) => {
    acted.push(action);
    game = applyPlayerAction(game, "s1", action, 0);
    void rerender({ view: seenFrom(game, "s1", 0) });
  };
  const view = seenFrom(game, "s1", 0);
  const { rerender } = renderPlayer({ view, onact });
  screen.getByRole("button", { name: "Raise hand" }).focus();

  await user.keyboard("{Enter>5/}");
  expect(acted).toEqual([raising]);
  await user.keyboard("{Enter}{Enter}");

  expect(acted.slice(1)).toEqual([lowering, raising]);
});

test("a double click elsewhere on the screen of a Player counts only once", async () => {
  const user = userEvent.setup();
  let clicks = 0;
  renderPlayer({ view: seenFrom(votingGame(), "s1", 0) });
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
  const view = seenFrom(votingGame(), "s1", 0);
  const { rerender } = renderPlayer({ view });
  expect(screen.queryByText(text)).toBeNull();

  await rerender({ clickCameTooLate: true });

  expect(screen.getByText(text)).toBeVisible();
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
  expect(screen.getByRole("button", { name: "Raise hand" })).toBeVisible();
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
  expect(screen.queryByRole("button", { name: "Lower hand" })).toBeNull();
  expect(screen.getByText("Your vote stands: hand raised.")).toBeVisible();
});

test("with reduced motion the Pointer jumps to the Seat it has reached, without an animation", async () => {
  const { animate } = stubAnimate();
  const game = votingInTurn();
  const { container, rerender } = renderPlayer({ view: seenFrom(game, "s1", 3999) });
  const pointer = container.querySelector<HTMLElement>(".table > div[aria-hidden]")!;
  const standsAt = (seat: number) => {
    const { left, top } = renderedPlaces(3)[seat].pointer;
    return { left: `${left}px`, top: `${top}px` };
  };
  expect(pointer).toHaveStyle(standsAt(2));

  await rerender({ view: seenFrom(game, "s1", 4000) });

  expect(pointer).toHaveStyle(standsAt(0));
  expect(animate).not.toHaveBeenCalled();
});

test.each([["de", "Los"], ["en", "Go"]] as const)(
  "in the language %s a Player sees 3, 2, 1 and %s before the first Seat is reached, and can raise the hand",
  async (language, go) => {
    currentLanguage.choose(language);
    const game = votingInTurn();
    const { rerender } = renderPlayer({ view: seenFrom(game, "s1", 0) });
    const texts = nominationTexts;

    for (const [now, countdown] of [[0, "3"], [1000, "2"], [2000, "1"], [3000, go]] as const) {
      await rerender({ view: seenFrom(game, "s1", now) });
      expect(screen.getByRole("heading", { name: countdown })).toBeVisible();
      expect(screen.queryByRole("heading", { name: texts.votesOfNeeded[language](0, 2) })).toBeNull();
      expect(screen.getByRole("button", { name: texts.raiseHand[language] })).toBeVisible();
      expect(screen.getByText(texts.pointerAt[language]("Clara"))).toBeVisible();
    }

    await rerender({ view: seenFrom(game, "s1", 4000) });
    expect(screen.queryByRole("heading", { name: go })).toBeNull();
    expect(screen.getByRole("heading", { name: texts.votesOfNeeded[language](0, 2) })).toBeVisible();
  },
);

test("a winner entered during a vote takes its place in the centre of the table", () => {
  const chooseWinner: ModeratorAction = { type: "chooseWinner", team: "islanders" };
  const won = applyModeratorAction(votingGame(), chooseWinner, Math.random);
  const view = seenFrom(won, "s1", 0);

  renderPlayer({ view });

  expect(screen.getByRole("heading", { name: "Team Islanders wins" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "0 of 1" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Raise hand" })).toBeNull();
});

test.each<[string, ModeratorAction]>([
  ["closed", { type: "closeVote" }],
  ["ended early", { type: "abortVote" }],
  ["cancelled", { type: "cancelNomination" }],
])("Role, Bluff and Guess give way to the hands during a Vote and are back once it is %s", async (_, ending) => {
  const day = votingInTurn();
  const dealt = applyModeratorAction(
    day, { type: "changeIdentity", seat: "s1", field: "trueRole", value: "tide-reader" }, Math.random,
  );
  const voting = applyPlayerAction(dealt, "s2", raising, 0);
  const notes = { ...noNotes, guesses: { s3: "goat-keeper" }, bluffs: { s1: "net-mender" } };
  const { rerender } = renderPlayer({ view: seenFrom(voting, "s1", 0), notes });
  expect(votesShown()).toEqual([
    "Vote of Anna: still open", "Vote of Ben: hand raised", "Vote of Clara: still open",
  ]);
  expect(screen.getByRole("list", { name: "Seats" })).not.toHaveTextContent(/Goat Keeper|Bluff/);

  await rerender({ view: seenFrom(voting, "s1", 5000) });
  expect(votesShown()).toEqual([
    "Vote of Anna: none", "Vote of Ben: hand raised, 1 so far", "Vote of Clara: still open",
  ]);

  const ended = applyModeratorAction(voting, ending, Math.random);
  await rerender({ view: seenFrom(ended, "s1", 5000) });
  expect(votesShown()).toEqual([]);
  expect(discOf("Anna")).toHaveAccessibleName("Role of Anna: Net Mender, Bluff, Islanders");
  expect(discOf("Clara")).toHaveAccessibleName(/Goat Keeper/);
});

test("a Player sees who nominates whom while the Pointer moves", async () => {
  const game = votingInTurn();
  const { container, rerender } = renderPlayer({ view: seenFrom(game, "s1", 0) });

  for (const now of [0, 4000, 5000]) {
    await rerender({ view: seenFrom(game, "s1", now) });
    expect(pictureOf("Ben")).toHaveTextContent("nominates");
    expect(pictureOf("Clara")).toHaveTextContent("is nominated");
    expect(container.querySelector(".nomination-arrow")).not.toBeNull();
  }

  const closed = applyModeratorAction(game, { type: "closeVote" }, Math.random);
  await rerender({ view: seenFrom(closed, "s1", 7000) });
  expect(pictureOf("Ben")).not.toHaveTextContent(/nominate/);
  expect(container.querySelector(".nomination-arrow")).toBeNull();
});

test("a Vote all at once shows the hands on the discs and has no Pointer, and its result keeps them at the Seats", async () => {
  const raised = applyPlayerAction(votingGame(), "s1", raising, 0);
  const { container, rerender } = renderPlayer({ view: seenFrom(raised, "s2", 0) });

  expect(votesShown()).toEqual([
    "Vote of Anna: hand raised", "Vote of Ben: still open", "Vote of Clara: still open",
  ]);
  expect(container.querySelector(".pointer")).toBeNull();
  expect(screen.getByRole("heading", { name: "1 of 1" })).toBeVisible();

  const closed = applyModeratorAction(raised, { type: "closeVote" }, Math.random);
  await rerender({ view: seenFrom(closed, "s2", 0) });
  expect(votesShown()).toEqual([]);
  expect(pictureOf("Anna")).toHaveTextContent("hand raised");
  expect(screen.getByRole("heading", { name: "1 of 1" })).toBeVisible();
});

test("a revealed game shows its Roles on the discs, also when a Vote was still open", () => {
  const actions: ModeratorAction[] = [
    { type: "changeIdentity", seat: "s2", field: "trueRole", value: "net-mender" },
    { type: "chooseWinner", team: "islanders" },
    { type: "revealEverything" },
  ];
  const ended = actions.reduce(
    (game, action) => applyModeratorAction(game, action, Math.random), votingInTurn(),
  );

  const { container } = renderPlayer({ view: seenFrom(ended, "s1", 4000) });

  expect(discOf("Ben")).toHaveTextContent("Net Mender");
  expect(votesShown()).toEqual([]);
  expect(container.querySelector(".pointer, .nomination-arrow")).toBeNull();
});
