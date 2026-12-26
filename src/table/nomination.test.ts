// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, test } from "vitest";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { emptyGame, type Game, type SeatId } from "./game";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { currentNomination, todaysNominations } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";
import { giveSeat } from "./seats";
import { nominationsToday, standing } from "./voteStanding";

function dayOne(): Game {
  const { rulebook, roleSet } = islandPair();
  const seats = ["Anna", "Ben", "Clara", "Dora", "Emil"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  return actions(
    { ...emptyGame, seats },
    { type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
  );
}

function standingOf(game: Game) {
  const today = todaysNominations(game, 0);
  return standing(today);
}

function countsOf(game: Game, seat: SeatId) {
  const today = todaysNominations(game, 0);
  return nominationsToday(today, seat);
}

function actions(game: Game, ...steps: ModeratorAction[]): Game {
  return steps.reduce((current, step) => applyModeratorAction(current, step, Math.random), game);
}

function hands(game: Game, raised: boolean, ...seats: SeatId[]): Game {
  const action = { type: "raiseHand", raised, attempt: game.voteAttempt } as const;
  return seats.reduce((current, seat) => applyPlayerAction(current, seat, action, 0), game);
}

function nominated(game: Game, nominator: SeatId, nominee: SeatId): Game {
  return actions(
    game,
    { type: "nominate", nominator, nominee },
    { type: "startVote", pace: 1000, start: 0 },
  );
}

test("Players raise and lower their hands from the Nomination until the vote closes", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });
  const early = hands(hands(entered, true, "s3", "s4"), false, "s4");
  expect(viewFor(early, "s3", 0).nomination).toEqual({
    nominator: "s1",
    nominee: "s2",
    nominatorName: "Anna",
    nomineeName: "Ben",
    state: "entered",
    attempt: 1,
    hands: ["s3"],
    votes: 0,
    needed: 3,
  });

  const voting = actions(early, { type: "startVote", pace: 1000, start: 0 });
  expect(viewFor(voting, "s1", 0).nomination).toMatchObject({ hands: ["s3"], votes: 1 });
  const raised = hands(voting, true, "s4", "s5");
  const changedMind = hands(raised, false, "s4");
  const closed = actions(changedMind, { type: "closeVote" });
  const tooLate = hands(closed, true, "s1");

  expect(viewFor(changedMind, "s1", 0).nomination).toMatchObject({
    state: "voting",
    hands: ["s3", "s5"],
    votes: 2,
  });
  expect(viewFor(tooLate, "s2", 0).nomination).toMatchObject({
    state: "closed",
    hands: ["s3", "s5"],
    votes: 2,
  });
});

test("a new nomination begins without hands", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });
  const raised = hands(entered, true, "s3");

  const replaced = actions(raised, { type: "nominate", nominator: "s2", nominee: "s3" });

  expect(viewFor(replaced, "s1", 0).nomination?.hands).toEqual([]);
});

test("whoever gets a Seat before the vote inherits its weight and a hand set by the Moderator, but no opinion", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });
  const raised = actions(
    hands(entered, true, "s3"),
    { type: "changeVote", nomination: 0, seat: "s3", weight: 2 },
    { type: "changeVote", nomination: 0, seat: "s4", raised: true },
  );

  const handedOver = giveSeat(giveSeat(raised, "s3", "Finn"), "s4", "Greta");
  const raisedAgain = hands(handedOver, true, "s3");
  const voting = actions(raisedAgain, { type: "startVote", pace: 1000, start: 0 });

  expect(viewFor(handedOver, "s1", 0).nomination?.hands).toEqual(["s4"]);
  expect(viewFor(voting, "s1", 0).nomination).toMatchObject({ hands: ["s3", "s4"], votes: 3 });
});

test("whoever gets a Seat during the vote inherits its hand", () => {
  const raised = hands(nominated(dayOne(), "s1", "s2"), true, "s3");

  const handedOver = giveSeat(raised, "s3", "Finn");

  expect(viewFor(handedOver, "s1", 0).nomination).toMatchObject({ hands: ["s3"], votes: 1 });
});

test("a nomination entered before the Roles are shown counts only once the first day does", () => {
  const { rulebook, roleSet } = islandPair();
  const dayFirst = { ...votingAllAtOnce(rulebook), startsWith: "day" as const };
  const hidden = actions(
    { ...emptyGame, seats: dayOne().seats },
    { type: "chooseGame", rulebook: dayFirst, roleSet },
    { type: "nominate", nominator: "s1", nominee: "s2" },
  );
  const shown = actions(hidden, { type: "showRoles" });

  expect(currentNomination(hidden, 0)).toBeUndefined();
  expect(todaysNominations(hidden, 0)).toEqual([]);
  expect(viewFor(hidden, "s3", 0).nomination).toBeUndefined();
  expect(currentNomination(shown, 0)).toMatchObject({ state: "entered" });
  expect(todaysNominations(shown, 0)).toHaveLength(1);
});

test("a nomination entered after dealing again belongs to the day the Roles are shown on", () => {
  const dayTwo = actions(dayOne(), { type: "nextPhase" }, { type: "nextPhase" });

  const shown = actions(
    dayTwo,
    { type: "dealRoles", roles: [] },
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "showRoles" },
  );

  expect(currentNomination(shown, 0)).toMatchObject({ state: "entered" });
});

test("the votes needed count a Pending Death as alive and follow the Rulebook", () => {
  const game = actions(
    nominated(dayOne(), "s1", "s2"),
    { type: "changeLife", seat: "s4", life: "pendingDeath" },
    { type: "changeLife", seat: "s5", life: "dead" },
  );
  const withNeeded = (needed: "atLeastHalf" | "moreThanHalf" | "none") => {
    const rulebook = { ...game.rulebook!, voting: { ...game.rulebook!.voting, needed } };
    return viewFor({ ...game, rulebook }, "s1", 0).nomination?.needed;
  };

  expect([withNeeded("atLeastHalf"), withNeeded("moreThanHalf"), withNeeded("none")])
      .toEqual([2, 3, undefined]);
});

test("a Pending Death raises a hand like the living, a Seat not at the table does not", () => {
  const game = actions(
    nominated(dayOne(), "s1", "s2"),
    { type: "changeLife", seat: "s4", life: "pendingDeath" },
  );

  const raised = hands(game, true, "s4", "unknown");

  expect(viewFor(raised, "s1", 0).nomination?.hands).toEqual(["s4"]);
});

test("the Moderator changes any vote and its weight, also of an earlier day", () => {
  const firstDay = actions(
    hands(nominated(dayOne(), "s1", "s2"), true, "s3"),
    { type: "closeVote" },
    { type: "nextPhase" },
    { type: "nextPhase" },
  );
  const secondDay = nominated(firstDay, "s2", "s3");

  const changed = actions(
    secondDay,
    { type: "changeVote", nomination: 0, seat: "s4", raised: true },
    { type: "changeVote", nomination: 0, seat: "s3", weight: 3 },
    { type: "changeVote", nomination: 1, seat: "s5", raised: true, weight: 2 },
  );

  expect(changed.nominations?.map(({ day, votes }) => ({ day, votes }))).toEqual([
    {
      day: 1,
      votes: [
        { seat: "s3", raised: true, weight: 3 },
        { seat: "s4", raised: true, weight: 1, byModerator: true },
      ],
    },
    { day: 2, votes: [{ seat: "s5", raised: true, weight: 2, byModerator: true }] },
  ]);
  expect(viewFor(changed, "s1", 0).nomination).toMatchObject({ hands: ["s5"], votes: 2 });
});

test("a cancelled nomination is gone, and one left open ends with the day", () => {
  const cancelled = actions(
    dayOne(),
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "cancelNomination" },
  );
  expect(cancelled.nominations).toEqual([]);
  expect(viewFor(cancelled, "s1", 0).nomination).toBeUndefined();

  const leftOpen = actions(nominated(dayOne(), "s1", "s2"), { type: "nextPhase" });
  expect(leftOpen.nominations).toEqual([]);
});

test("the Moderator sees how often each Seat nominated or was nominated today", () => {
  const firstDay = actions(
    nominated(dayOne(), "s1", "s2"),
    { type: "closeVote" },
    { type: "nextPhase" },
    { type: "nextPhase" },
  );
  const secondDay = actions(
    nominated(firstDay, "s1", "s3"),
    { type: "closeVote" },
    { type: "nominate", nominator: "s1", nominee: "s4" },
  );

  const counts = ["s1", "s2", "s3", "s4"].map((seat) => countsOf(secondDay, seat));
  expect(counts).toEqual([
    { asNominator: 2, asNominee: 0 },
    { asNominator: 0, asNominee: 0 },
    { asNominator: 0, asNominee: 1 },
    { asNominator: 0, asNominee: 1 },
  ]);
});

test("the Moderator sees the leader of today, whether the votes suffice, and a tie", () => {
  const first = actions(hands(nominated(dayOne(), "s1", "s2"), true, "s1", "s3"), {
    type: "closeVote",
  });
  expect(standingOf(dayOne())).toBeUndefined();
  expect(standingOf(first)).toEqual({ leaders: ["Ben"], votes: 2, needed: 3, suffices: false });

  const second = actions(hands(nominated(first, "s2", "s3"), true, "s1", "s2", "s4"), {
    type: "closeVote",
  });
  expect(standingOf(second)).toEqual({ leaders: ["Clara"], votes: 3, needed: 3, suffices: true });

  const tie = actions(hands(nominated(second, "s3", "s4"), true, "s1", "s2", "s3"), {
    type: "closeVote",
  });
  expect(standingOf(tie)).toEqual({
    leaders: ["Clara", "Dora"],
    votes: 3,
    needed: 3,
    suffices: true,
  });
  expect(tie.seats.every((seat) => seat.life === undefined)).toBe(true);
});

test("each vote of today is judged by the votes needed when it closed", () => {
  const twoDead: ModeratorAction[] = [
    { type: "changeLife", seat: "s4", life: "dead" },
    { type: "changeLife", seat: "s5", life: "dead" },
  ];
  const twoVotesFor = (game: Game, nominee: SeatId) =>
    actions(hands(nominated(game, "s1", nominee), true, "s1", "s2"), { type: "closeVote" });

  const needingThree = twoVotesFor(dayOne(), "s2");
  const thenTwo = twoVotesFor(actions(needingThree, ...twoDead), "s3");
  expect(standingOf(thenTwo)).toEqual({ leaders: ["Clara"], votes: 2, needed: 2, suffices: true });

  const needingTwo = twoVotesFor(actions(dayOne(), ...twoDead), "s2");
  const revived = actions(
    needingTwo,
    { type: "changeLife", seat: "s4", life: "alive" },
    { type: "changeLife", seat: "s5", life: "alive" },
  );
  const thenThree = twoVotesFor(revived, "s3");
  expect(standingOf(thenThree)).toEqual({ leaders: ["Ben"], votes: 2, needed: 2, suffices: true });

  const oneMore = actions(
    thenThree, { type: "changeVote", nomination: 0, seat: "s2", raised: false },
  );
  expect(standingOf(oneMore)).toEqual({ leaders: ["Clara"], votes: 2, needed: 3, suffices: false });
});

test("the votes needed of a closed vote stay as they were when it closed", () => {
  const closed = actions(hands(nominated(dayOne(), "s1", "s2"), true, "s1", "s3", "s4"), {
    type: "closeVote",
  });

  const executed = actions(closed, { type: "changeLife", seat: "s2", life: "dead" });

  expect(viewFor(executed, "s1", 0).nomination).toMatchObject({ votes: 3, needed: 3 });
  expect(standingOf(executed)).toMatchObject({ votes: 3, needed: 3, suffices: true });
});

test("a Player is told the standing of today, which gives no Pending Death away", () => {
  const closed = actions(hands(nominated(dayOne(), "s1", "s2"), true, "s1", "s3", "s4"), {
    type: "closeVote",
  });
  const next = nominated(closed, "s2", "s3");
  const pending: ModeratorAction[] = ["s2", "s4", "s5"].map((seat) => ({
    type: "changeLife", seat, life: "pendingDeath",
  }));
  const pendingFromTheStart = actions(
    hands(nominated(actions(dayOne(), ...pending), "s1", "s2"), true, "s1", "s3", "s4"),
    { type: "closeVote" },
  );

  const told = viewFor(next, "s1", 0);

  expect(told.standing).toEqual({ leaders: ["Ben"], votes: 3, needed: 3, suffices: true });
  expect(viewFor(actions(next, ...pending), "s1", 0)).toEqual(told);
  expect(viewFor(pendingFromTheStart, "s1", 0)).toEqual(viewFor(closed, "s1", 0));
  expect(viewFor(actions(closed, { type: "nextPhase" }), "s1", 0).standing).toBeUndefined();
});

test("a deleted Seat's hand no longer counts", () => {
  const raised = hands(nominated(dayOne(), "s1", "s2"), true, "s3", "s4");

  const deleted = actions(raised, { type: "deleteSeat", seat: "s4" });

  expect(viewFor(deleted, "s1", 0).nomination).toMatchObject({ hands: ["s3"], votes: 1 });
});

test("a hand lowered by deleting its Seat stays out of the vote when it closes", () => {
  const raised = hands(nominated(dayOne(), "s1", "s2"), true, "s3", "s4");

  const closed = actions(raised, { type: "deleteSeat", seat: "s4" }, { type: "closeVote" });

  expect(viewFor(closed, "s1", 0).nomination).toMatchObject({ hands: ["s3"], votes: 1 });
});

describe("a closed vote", () => {
  const closed = actions(hands(nominated(dayOne(), "s1", "s2"), true, "s3", "s4"), {
    type: "closeVote",
  });

  test("keeps its hands, total and names when Seats are deleted", () => {
    const deleted = ["s1", "s2", "s3"].reduce(
      (game, seat) => actions(game, { type: "deleteSeat", seat }),
      closed,
    );

    expect(viewFor(deleted, "s4", 0).nomination).toEqual(viewFor(closed, "s4", 0).nomination);
    expect(standingOf(deleted)).toEqual(standingOf(closed));
    expect(countsOf(deleted, "s1")).toEqual({ asNominator: 1, asNominee: 0 });
  });

  test("keeps the names of those who took part when their Seats are handed over", () => {
    const handedOver = giveSeat(giveSeat(closed, "s1", "Finn"), "s2", "Greta");

    expect(viewFor(handedOver, "s4", 0).nomination).toMatchObject({
      nominatorName: "Anna",
      nomineeName: "Ben",
    });
    expect(standingOf(handedOver)?.leaders).toEqual(["Ben"]);
    expect(countsOf(handedOver, "s2")).toEqual({ asNominator: 0, asNominee: 1 });
  });
});

test("an open nomination names who sits on a Seat now, or who last sat on a deleted one", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });

  const changed = actions(giveSeat(entered, "s2", "Greta"), { type: "deleteSeat", seat: "s1" });

  expect(viewFor(changed, "s3", 0).nomination).toMatchObject({
    nominatorName: "Anna",
    nomineeName: "Greta",
  });
});

test("an open nomination keeps the last name of a Seat handed over and then deleted", () => {
  const entered = actions(dayOne(), { type: "nominate", nominator: "s1", nominee: "s2" });

  const deleted = actions(giveSeat(entered, "s2", "Greta"), { type: "deleteSeat", seat: "s2" });

  expect(viewFor(deleted, "s3", 0).nomination?.nomineeName).toBe("Greta");
});

test("choosing another game drops the nominations of the one before", () => {
  const closed = actions(nominated(dayOne(), "s1", "s2"), { type: "closeVote" });

  const chosen = actions(closed, { type: "chooseGame", ...islandPair() });

  expect(chosen.nominations).toEqual([]);
});
