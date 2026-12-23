// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, test } from "vitest";
import type { VotingRules } from "../content/rulebook";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { emptyGame, type Game } from "./game";
import type { Life } from "./life";
import { applyModeratorAction, type ModeratorAction } from "./moderatorAction";
import { closeVoteInTime } from "./nomination";
import { applyPlayerAction } from "./playerAction";
import { viewFor } from "./playerView";
import { giveSeat } from "./seats";

type DeadVotes = VotingRules["deadVotes"];

/** Clara is dead in every game here. */
const clara = "s3";
const revive = { type: "changeLife", seat: clara, life: "alive" } as const;
const kill = { type: "changeLife", seat: clara, life: "dead" } as const;
const giveBack = { type: "changeLastVote", seat: clara, spent: false } as const;
const takeAway = { type: "changeLastVote", seat: clara, spent: true } as const;

function dayOne(deadVotes: DeadVotes, order: VotingRules["order"] = "allAtOnce"): Game {
  const { rulebook, roleSet } = islandPair();
  const ordered = order === "allAtOnce" ? votingAllAtOnce(rulebook) : rulebook;
  const voting = { ...ordered.voting, deadVotes };
  const seats = ["Anna", "Ben", "Clara", "Dora"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  return actions(
    { ...emptyGame, seats },
    { type: "chooseGame", rulebook: { ...ordered, voting }, roleSet },
    { type: "showRoles" },
    { type: "nextPhase" },
    kill,
  );
}

function actions(game: Game, ...steps: ModeratorAction[]): Game {
  return steps.reduce((current, step) => applyModeratorAction(current, step, Math.random), game);
}

function opened(game: Game): Game {
  return actions(
    game,
    { type: "nominate", nominator: "s1", nominee: "s2" },
    { type: "startVote", pace: 1000, start: 0 },
  );
}

function clarasHand(game: Game, raised: boolean, now = 0): Game {
  const action = { type: "raiseHand", raised, attempt: game.voteAttempt } as const;
  return applyPlayerAction(game, clara, action, now);
}

/** A whole vote in which Clara tries to raise her hand. */
function voted(game: Game): Game {
  const raised = clarasHand(opened(game), true);
  return actions(raised, { type: "closeVote" });
}

/** A whole vote in which Clara leaves her hand down. */
function passed(game: Game): Game {
  return actions(opened(game), { type: "closeVote" });
}

function corrected(game: Game, nomination: number, raised: boolean): Game {
  return actions(game, { type: "changeVote", nomination, seat: clara, raised });
}

function claraCanVote(game: Game): boolean | undefined {
  return viewFor(game, "s1", 0).seats.find((seat) => seat.id === clara)?.canVote;
}

function claraRaised(game: Game): boolean | undefined {
  return viewFor(game, "s1", 0).nomination?.hands.includes(clara);
}

describe("what the Rulebook allows the dead", () => {
  test.each<[DeadVotes, boolean[]]>([
    ["none", [false, false]],
    ["onePerDeath", [true, false]],
    ["onePerGame", [true, false]],
    ["unlimited", [true, true]],
  ])("%s: raises the hand in the first and the second vote: %j", (deadVotes, expected) => {
    const first = voted(dayOne(deadVotes));
    const second = voted(first);

    expect([claraRaised(first), claraRaised(second)]).toEqual(expected);
  });

  test.each<[DeadVotes, boolean[]]>([
    ["none", [false, false]],
    ["onePerDeath", [true, false]],
    ["onePerGame", [true, false]],
    ["unlimited", [true, true]],
  ])("%s: everyone sees who can vote before and after a vote: %j", (deadVotes, expected) => {
    const before = dayOne(deadVotes);

    expect([claraCanVote(before), claraCanVote(voted(before))]).toEqual(expected);
  });
});

describe("spending the last vote", () => {
  test("only a raised hand in a vote that closes spends it", () => {
    const raised = clarasHand(opened(dayOne("onePerDeath")), true);

    expect(claraCanVote(raised)).toBe(true);
    expect(claraRaised(clarasHand(raised, false))).toBe(false);
    expect(claraCanVote(passed(dayOne("onePerDeath")))).toBe(true);
    expect(claraCanVote(actions(raised, { type: "cancelNomination" }))).toBe(true);
    expect(claraCanVote(actions(raised, { type: "nextPhase" }))).toBe(true);
  });

  test("a hand raised before the vote spends nothing until the vote closes", () => {
    const nominate = { type: "nominate", nominator: "s1", nominee: "s2" } as const;
    const shown = clarasHand(actions(dayOne("onePerGame"), nominate), true);
    const started = actions(shown, { type: "startVote", pace: 1000, start: 0 });

    expect([claraRaised(shown), claraRaised(started)]).toEqual([true, true]);
    expect([claraCanVote(shown), claraCanVote(started)]).toEqual([true, true]);
    expect(claraCanVote(actions(started, { type: "closeVote" }))).toBe(false);
  });

  test("in a vote in turn the pointer locks it, and aborting does not spend it", () => {
    const raised = clarasHand(opened(dayOne("onePerGame", "inTurn")), true);
    const reached = clarasHand(raised, false, 5000);
    const closed = closeVoteInTime(reached, 7250);

    expect(claraRaised(reached)).toBe(true);
    expect(claraCanVote(actions(reached, { type: "abortVote" }))).toBe(true);
    expect(closed.nominations?.[0].state).toBe("closed");
    expect(claraCanVote(closed)).toBe(false);
  });

  test("a vote cast while alive to the Players spends nothing", () => {
    const alive = actions(dayOne("onePerGame"), revive);
    const pending = actions(alive, { type: "changeLife", seat: clara, life: "pendingDeath" });

    const dead = [alive, pending].map((game) => actions(voted(game), kill));

    expect(dead.map(claraCanVote)).toEqual([true, true]);
    expect(dead.map((game) => claraCanVote(corrected(corrected(game, 0, false), 0, true))))
        .toEqual([true, true]);
  });
});

describe("a vote lost between raising the hand and the start", () => {
  const nominate = { type: "nominate", nominator: "s1", nominee: "s2" } as const;
  const start = { type: "startVote", pace: 1000, start: 0 } as const;
  const change = { type: "changeVote", nomination: 0, seat: clara } as const;
  const clarasVote = (game: Game) => [claraRaised(game), viewFor(game, "s1", 0).nomination?.votes];

  test.each<[string, Game, ModeratorAction]>([
    ["dead with no vote for the dead", actions(dayOne("none"), revive), kill],
    ["the last vote taken away", dayOne("onePerDeath"), takeAway],
  ])("%s: the Player's hand does not go into the vote", (_, before, loss) => {
    const raised = clarasHand(actions(before, nominate), true);

    const started = actions(raised, loss, start);

    expect(clarasVote(started)).toEqual([false, 0]);
  });

  test("a hand and a weight the Moderator gave stay", () => {
    const nominated = actions(dayOne("none"), nominate);
    const given = actions(nominated, { ...change, raised: true, weight: 2 }, start);
    const weighted = clarasHand(actions(dayOne("none"), revive, nominate), true);
    const lost = actions(weighted, { ...change, weight: 2 }, kill, start);
    const givenAgain = actions(lost, { ...change, raised: true });

    expect(clarasVote(given)).toEqual([true, 2]);
    expect([clarasVote(lost), clarasVote(givenAgain)]).toEqual([[false, 0], [true, 2]]);
  });

  test("a hand the Player raises again is their own once more", () => {
    const nominated = actions(dayOne("none"), revive, nominate);
    const given = actions(nominated, { ...change, raised: true });

    const ownAgain = clarasHand(clarasHand(given, false), true);

    expect(clarasVote(actions(ownAgain, kill, start))).toEqual([false, 0]);
  });
});

describe("correcting a closed vote", () => {
  test("lowering the hand gives the last vote back, raising it spends it", () => {
    const spent = voted(dayOne("onePerDeath"));
    const lowered = corrected(spent, 0, false);

    expect(claraCanVote(lowered)).toBe(true);
    expect(claraCanVote(corrected(lowered, 0, true))).toBe(false);
  });

  test("the last vote stays spent as long as another vote spends it", () => {
    const spentLater = voted(passed(dayOne("onePerDeath")));
    const both = corrected(spentLater, 0, true);

    expect(claraCanVote(corrected(both, 0, false))).toBe(false);
    expect(claraCanVote(corrected(both, 1, false))).toBe(false);
    expect(claraCanVote(corrected(corrected(both, 1, false), 0, false))).toBe(true);
  });

  test.each<[DeadVotes, boolean]>([["onePerDeath", true], ["onePerGame", false]])(
    "%s: raising the hand in a vote of an earlier death leaves a last vote: %s",
    (deadVotes, expected) => {
      const diedAgain = actions(passed(dayOne(deadVotes)), revive, kill);

      expect(claraCanVote(corrected(diedAgain, 0, true))).toBe(expected);
    },
  );

  test("lowering the hand in a vote of an earlier death does not give back the new last vote", () => {
    const diedAgain = voted(actions(voted(dayOne("onePerDeath")), revive, kill));

    expect(claraCanVote(corrected(diedAgain, 0, false))).toBe(false);
  });
});

describe("returning to life and dying again", () => {
  test.each<[DeadVotes, boolean[]]>([
    ["onePerDeath", [true, true, true]],
    ["onePerGame", [false, true, false]],
  ])("%s: can vote after spending, not spending and losing the last vote: %j", (deadVotes, expected) => {
    const dead = dayOne(deadVotes);
    const befores = [voted(dead), passed(dead), actions(dead, takeAway)];

    const again = befores.map((game) => actions(game, revive, kill));

    expect(again.map(claraCanVote)).toEqual(expected);
  });
});

describe("the Moderator's word on a last vote", () => {
  test("gives it back and takes it away at any time", () => {
    const spent = voted(dayOne("onePerGame"));
    const givenBack = actions(spent, giveBack);

    expect(claraCanVote(givenBack)).toBe(true);
    expect(claraRaised(givenBack)).toBe(true);
    expect(claraCanVote(voted(givenBack))).toBe(false);
    expect(claraCanVote(actions(dayOne("onePerGame"), takeAway))).toBe(false);
    expect(claraCanVote(actions(dayOne("onePerGame"), takeAway, giveBack))).toBe(true);
  });

  test("taken away in an open vote leaves the Player only to lower the hand", () => {
    const raised = clarasHand(opened(dayOne("onePerDeath")), true);

    const lowered = clarasHand(actions(raised, takeAway), false);

    expect(claraRaised(lowered)).toBe(false);
    expect(claraRaised(clarasHand(lowered, true))).toBe(false);
  });

  test("stands against correcting the vote it was about", () => {
    const spentAgain = voted(actions(voted(dayOne("onePerDeath")), giveBack));
    const takenAway = actions(passed(dayOne("onePerDeath")), takeAway);

    expect(claraCanVote(corrected(spentAgain, 0, false))).toBe(false);
    expect(claraCanVote(corrected(corrected(takenAway, 0, true), 0, false))).toBe(false);
  });

  test("leaves the other votes to spend the one given back", () => {
    const givenBack = actions(voted(passed(dayOne("onePerDeath"))), giveBack);

    expect(claraCanVote(corrected(givenBack, 0, true))).toBe(false);
  });

  test("taking away a vote already spent changes nothing", () => {
    const takenTwice = actions(voted(dayOne("onePerDeath")), takeAway);

    expect(claraCanVote(corrected(takenTwice, 0, false))).toBe(true);
  });

  test("about a Player alive to the others stays hidden until the death", () => {
    const alive = actions(dayOne("onePerDeath"), revive);
    const lives: Life[] = ["alive", "pendingDeath"];

    for (const life of lives) {
      const before = actions(alive, { type: "changeLife", seat: clara, life });
      const after = actions(before, takeAway);

      expect(viewFor(after, "s1", 0)).toEqual(viewFor(before, "s1", 0));
      expect(claraCanVote(actions(after, kill))).toBe(false);
    }
  });
});

test("the last vote belongs to the Seat and the game", () => {
  const { rulebook, roleSet } = dayOne("onePerGame");
  const chooseGame = { type: "chooseGame", rulebook: rulebook!, roleSet: roleSet! } as const;
  const spent = [voted(dayOne("onePerGame")), actions(dayOne("onePerGame"), takeAway)];

  expect(spent.map((game) => claraCanVote(giveSeat(game, clara, "Emil")))).toEqual([false, false]);
  expect(spent.map((game) => claraCanVote(actions(game, { type: "dealRoles", roles: [] }))))
      .toEqual([false, false]);
  expect(spent.map((game) => claraCanVote(actions(game, chooseGame)))).toEqual([true, true]);
  expect(spent.map((game) => claraCanVote(actions(game, { type: "newGame" }, chooseGame, kill))))
      .toEqual([true, true]);
});
