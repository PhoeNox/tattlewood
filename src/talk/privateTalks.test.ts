// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { islandPair } from "../content/testing/islandContent";
import { emptyGame, emptySeat, type Game } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import { theModerator, type PersonId } from "../table/person";
import {
  nextLapseOf, noPrivateTalks, privateTalksAfter, talksViewOf, type TalkEvent,
} from "./privateTalks";
import type { TalkAction } from "./talkAction";
import { acceptanceOf } from "./talksView";

/** Private Talks to which one thing after another happens, at first by day before any game. */
function talksAmong(...players: PersonId[]) {
  let talks = noPrivateTalks;
  let game: Game = { ...emptyGame, seats: players.map((seat) => emptySeat(seat, seat)) };
  let pages = players.map((seat) => ({ seat }));
  let now = 0;
  let lastId = 0;
  const newId = () => `talk ${lastId += 1}`;

  function happen(event: TalkEvent) {
    talks = privateTalksAfter(talks, event, { now, newId });
  }

  function act(by: PersonId, action: TalkAction) {
    happen({ type: "action", by, action });
  }

  function ask(from: PersonId, to: PersonId) {
    act(from, { type: "ask", to });
  }

  function answer(by: PersonId, from: PersonId, accepted: boolean) {
    act(by, { type: "answer", from, accepted });
  }

  function beginTalk(from: PersonId, to: PersonId) {
    ask(from, to);
    answer(to, from, true);
  }

  function play(...actions: ModeratorAction[]) {
    for (const action of actions) {
      game = applyModeratorAction(game, action, Math.random);
      happen({ type: "game", game });
    }
  }

  function followPages(next: typeof pages) {
    pages = next;
    happen({ type: "pages", pages });
  }

  const view = (person: PersonId) => talksViewOf(talks, person);

  happen({ type: "game", game });
  happen({ type: "pages", pages });

  return {
    act,
    ask,
    accept: (by: PersonId, from: PersonId) => answer(by, from, true),
    decline: (by: PersonId, from: PersonId) => answer(by, from, false),
    beginTalk,
    leave: (person: PersonId) => act(person, { type: "leave" }),
    play,
    /** The Moderator's page has no direct connection to these any more. */
    missConnectionTo: (...people: PersonId[]) => happen({ type: "unreached", people }),
    losePage: (person: PersonId) => followPages(pages.filter(({ seat }) => seat !== person)),
    openLaterPage: (person: PersonId) =>
      followPages(pages.map((page) => page.seat === person ? { ...page } : page)),
    wait: (milliseconds: number) => (now += milliseconds),
    pass: (milliseconds: number) => {
      now += milliseconds;
      happen({ type: "time" });
    },
    view,
    talkIdOf: (person: PersonId) => view(person).ownTalk?.id ?? "none",
    /** As the Moderator knows it, who always may know of all. */
    peopleTalking: () => view(theModerator).running?.map(({ people }) => people),
    now: () => talks,
  };
}

const startingWith = (startsWith: "day" | "night"): ModeratorAction => {
  const { rulebook, roleSet } = islandPair();
  return { type: "chooseGame", roleSet, rulebook: { ...rulebook, startsWith } };
};
const showRoles: ModeratorAction = { type: "showRoles" };
const nextPhase: ModeratorAction = { type: "nextPhase" };
const newGame: ModeratorAction = { type: "newGame" };
const winner: ModeratorAction = { type: "chooseWinner", team: "islanders" };
const firstNight = [startingWith("night"), showRoles];
const firstDay = [startingWith("day"), showRoles];

test("by day everyone may ask everyone else who has a page", () => {
  const { ask, losePage, view } = talksAmong("anna", "ben", "clara");
  losePage("clara");

  ask("anna", "ben");
  ask("anna", theModerator);
  ask("anna", "clara");
  ask("anna", "nobody");
  ask("anna", "anna");
  ask(theModerator, "ben");

  expect(view("anna")).toMatchObject({
    mayAsk: true, asked: ["ben", theModerator], camerasHidden: false,
  });
  expect(view("anna").connected).toEqual([theModerator, "anna", "ben"]);
  expect(view(theModerator)).toMatchObject({ mayAsk: true, askedBy: ["anna"], asked: ["ben"] });
  expect(view("ben").askedBy).toEqual(["anna", theModerator]);
});

test("by night only the Moderator may ask", () => {
  const { ask, play, view } = talksAmong("anna", "ben");
  play(...firstNight);

  ask("anna", "ben");
  ask("anna", theModerator);
  ask(theModerator, "ben");

  expect(view("anna")).toMatchObject({ mayAsk: false, asked: [], camerasHidden: true });
  expect(view("anna").connected).toBeUndefined();
  expect(view("ben").askedBy).toEqual([theModerator]);
  expect(view(theModerator)).toMatchObject({ mayAsk: true, askedBy: [], asked: ["ben"] });
});

test("only the two know of a Talk Request, and only the asked person can answer it", () => {
  const { ask, accept, beginTalk, view } = talksAmong("anna", "ben", "clara");
  beginTalk("anna", "ben");
  const before = [view("ben"), view(theModerator)];

  ask("clara", "anna");

  expect(view("anna").askedBy).toEqual(["clara"]);
  expect(view("clara").asked).toEqual(["anna"]);
  expect([view("ben"), view(theModerator)]).toEqual(before);

  accept("ben", "clara");

  expect(view("clara").ownTalk).toBeUndefined();
});

/** Anna and Ben are in one talk, Clara and Dora in another, Emil and Finn at the table. */
function talksOfTwoPairs() {
  const table = talksAmong("anna", "ben", "clara", "dora", "emil", "finn");
  table.beginTalk("anna", "ben");
  table.beginTalk("clara", "dora");
  return table;
}

test.each([
  {
    where: "both are at the table", asking: "emil", asked: "finn", announced: "beginsTalk",
    expected: [["anna", "ben"], ["clara", "dora"], ["emil", "finn"]],
  },
  {
    where: "only the asking person is in a talk", asking: "anna", asked: "emil",
    announced: "joinsTheirs", expected: [["anna", "ben", "emil"], ["clara", "dora"]],
  },
  {
    where: "only the asked person is in a talk", asking: "emil", asked: "anna",
    announced: "joinsOwn", expected: [["anna", "ben", "emil"], ["clara", "dora"]],
  },
  {
    where: "both are in different talks", asking: "anna", asked: "clara",
    announced: "joinsOwn", expected: [["ben"], ["clara", "dora", "anna"]],
  },
])(
  "when $where, accepting does what the page of the asked person announces: $announced",
  ({ asking, asked, announced, expected }) => {
    const { ask, accept, view, talkIdOf, peopleTalking } = talksOfTwoPairs();
    ask(asking, asked);
    const viewOfAsked = view(asked);
    const acceptance = acceptanceOf(viewOfAsked, asking);
    const [talkOfAsked, talkOfAsking] = [asked, asking].map(talkIdOf);

    accept(asked, asking);

    const talk = talkIdOf(asked);
    const happened = talk === talkOfAsked ? "joinsOwn"
      : talk === talkOfAsking ? "joinsTheirs" : "beginsTalk";
    expect(acceptance).toBe(announced);
    expect(happened).toBe(announced);
    expect(peopleTalking()).toEqual(expected);
  },
);

test("by night the page of an asked Player does not announce that the Moderator is in a talk already", () => {
  const { ask, beginTalk, play, view } = talksAmong("anna", "ben");
  play(...firstNight);
  beginTalk(theModerator, "anna");

  ask(theModerator, "ben");

  const asked = view("ben");
  expect(asked.running).toBeUndefined();
  expect(acceptanceOf(asked, theModerator)).toBe("beginsTalk");
});

test("the open Talk Requests of a sender stay when a new talk begins with them, so that several can join", () => {
  const { ask, accept, view, peopleTalking } = talksAmong("anna", "ben", "clara");
  ask("anna", "ben");
  ask("anna", "clara");

  accept("ben", "anna");

  expect(view("clara").askedBy).toEqual(["anna"]);

  accept("clara", "anna");

  expect(peopleTalking()).toEqual([["anna", "ben", "clara"]]);
});

test.each([
  { event: "by asking into it", asking: "emil", asked: "anna" },
  { event: "that asks them", asking: "anna", asked: "emil" },
])("the open Talk Requests of whoever joins a running talk $event lapse, those to them stay", ({ asking, asked }) => {
  const { ask, beginTalk, view } = talksOfTwoPairs();
  ask("emil", "finn");
  ask("clara", "emil");

  beginTalk(asking, asked);

  expect(view("emil").asked).toEqual([]);
  expect(view("finn").askedBy).toEqual([]);
  expect(view("emil").askedBy).toEqual(["clara"]);
});

test("the open Talk Requests of whoever leaves their talk lapse, those to them stay", () => {
  const { ask, leave, view, peopleTalking } = talksOfTwoPairs();
  ask("anna", "emil");
  ask("finn", "anna");

  leave("anna");

  expect(peopleTalking()).toEqual([["ben"], ["clara", "dora"]]);
  expect(view("emil").askedBy).toEqual([]);
  expect(view("anna").askedBy).toEqual(["finn"]);
});

test("Talk Requests between two people in the same talk lapse, and none can be sent", () => {
  const { ask, accept, view } = talksOfTwoPairs();
  ask("anna", "emil");
  ask("emil", "ben");

  accept("ben", "emil");

  expect(view("emil").askedBy).toEqual([]);
  expect(view("anna").asked).toEqual([]);

  ask("emil", "anna");

  expect(view("anna").askedBy).toEqual([]);
});

test("a withdrawn Talk Request is gone for both, and accepting it afterwards changes nothing", () => {
  const { act, ask, accept, view, peopleTalking } = talksAmong("anna", "ben");
  ask("anna", "ben");

  act("anna", { type: "withdraw", to: "ben" });

  expect(view("anna").asked).toEqual([]);
  expect(view("ben").askedBy).toEqual([]);

  accept("ben", "anna");

  expect(peopleTalking()).toEqual([]);
});

test("a Talk Request lapses after 30 seconds", () => {
  const { ask, pass, view, now } = talksAmong("anna", "ben");
  expect(nextLapseOf(now())).toBeUndefined();
  ask("anna", "ben");
  expect(nextLapseOf(now())).toBe(30_000);

  pass(29_999);

  expect(view("ben").askedBy).toEqual(["anna"]);

  pass(1);

  expect(view("ben").askedBy).toEqual([]);
  expect(view("anna").asked).toEqual([]);
  expect(nextLapseOf(now())).toBeUndefined();
});

test("a second Talk Request to the same person only starts the 30 seconds of the first anew", () => {
  const { ask, pass, view, now } = talksAmong("anna", "ben", "clara");
  ask("anna", "ben");
  ask("clara", "ben");
  pass(20_000);

  ask("anna", "ben");

  expect(view("ben").askedBy).toEqual(["anna", "clara"]);
  expect(view("anna").asked).toEqual(["ben"]);
  pass(29_999);
  expect(view("ben").askedBy).toEqual(["anna"]);
  expect(nextLapseOf(now())).toBe(50_000);
  pass(1);
  expect(view("ben").askedBy).toEqual([]);
});

test("an answer after the 30 seconds changes nothing, also when no passing of time was told before", () => {
  const { ask, accept, wait, view, peopleTalking } = talksAmong("anna", "ben");
  ask("anna", "ben");
  wait(30_000);

  accept("ben", "anna");

  expect(peopleTalking()).toEqual([]);
  expect(view("ben").askedBy).toEqual([]);
});

test("whoever is declined learns it for 5 seconds, and nobody else does", () => {
  const { ask, decline, pass, view, peopleTalking, now } = talksAmong("anna", "ben", "clara");
  ask("anna", "ben");

  decline("ben", "anna");

  expect(peopleTalking()).toEqual([]);
  expect(view("anna")).toMatchObject({ asked: [], declinedBy: ["ben"] });
  expect(view("ben")).toMatchObject({ askedBy: [], declinedBy: [] });
  expect(view("clara").declinedBy).toEqual([]);
  expect(nextLapseOf(now())).toBe(5_000);

  pass(4_999);

  expect(view("anna").declinedBy).toEqual(["ben"]);

  pass(1);

  expect(view("anna").declinedBy).toEqual([]);
});

test("asking again drops the note that the first Talk Request was declined", () => {
  const { ask, decline, view } = talksAmong("anna", "ben");
  ask("anna", "ben");
  decline("ben", "anna");

  ask("anna", "ben");

  expect(view("anna")).toMatchObject({ asked: ["ben"], declinedBy: [] });
});

test("by day the Moderator joins a talk without asking, which takes them out of their own", () => {
  const table = talksOfTwoPairs();
  const { act, ask, beginTalk, leave, talkIdOf, view, peopleTalking } = table;
  beginTalk(theModerator, "emil");
  ask(theModerator, "finn");
  ask("anna", theModerator);
  const talk = talkIdOf("anna");

  act(theModerator, { type: "join", talk });

  const others = [["clara", "dora"], ["emil"]];
  expect(peopleTalking()).toEqual([["anna", "ben", theModerator], ...others]);
  expect(view("finn").askedBy).toEqual([]);
  expect(view(theModerator).askedBy).toEqual([]);

  leave("anna");
  leave("ben");
  act(theModerator, { type: "join", talk });

  expect(peopleTalking()).toEqual([[theModerator], ...others]);
});

test("no Player can join a talk without asking", () => {
  const { act, talkIdOf, peopleTalking } = talksOfTwoPairs();
  const talk = talkIdOf("anna");

  act("emil", { type: "join", talk });

  expect(peopleTalking()).toEqual([["anna", "ben"], ["clara", "dora"]]);
});

test("by day whoever is left alone stays in the talk", () => {
  const { beginTalk, leave, peopleTalking } = talksAmong("anna", "ben");
  beginTalk("anna", "ben");

  leave("anna");

  expect(peopleTalking()).toEqual([["ben"]]);

  leave("ben");

  expect(peopleTalking()).toEqual([]);
});

test("by night a Player leaves the talk alone, and when the Moderator leaves all are at the table", () => {
  const { ask, beginTalk, leave, play, view, peopleTalking } = talksAmong("anna", "ben", "clara");
  play(...firstNight);
  beginTalk(theModerator, "anna");
  beginTalk(theModerator, "ben");
  ask(theModerator, "clara");

  leave("anna");

  expect(peopleTalking()).toEqual([[theModerator, "ben"]]);
  expect(view("clara").askedBy).toEqual([theModerator]);

  leave(theModerator);

  expect(peopleTalking()).toEqual([]);
  expect(view("clara").askedBy).toEqual([]);
});

/**
 * The Moderator and Anna talk, and the Moderator has asked Ben, which is possible at any time.
 * Clara and Dora talk as well if Players may.
 */
function talksAndRequestAfter(...before: ModeratorAction[]) {
  const table = talksAmong("anna", "ben", "clara", "dora");
  table.play(...before);
  table.beginTalk(theModerator, "anna");
  table.beginTalk("clara", "dora");
  table.ask(theModerator, "ben");
  return table;
}

const winnerAtNight = [...firstDay, nextPhase, winner];

test.each<{ event: string; before: ModeratorAction[]; action: ModeratorAction }>([
  { event: "the first Phase by day", before: [startingWith("day")], action: showRoles },
  { event: "the first Phase by night", before: [startingWith("night")], action: showRoles },
  { event: "nightfall", before: firstDay, action: nextPhase },
  { event: "the morning", before: firstNight, action: nextPhase },
  { event: "a winner entered by night", before: firstNight, action: winner },
  { event: "a new game by night", before: firstNight, action: newGame },
  { event: "the morning after a winner by night", before: winnerAtNight, action: nextPhase },
  {
    event: "a winner taken back by night", before: winnerAtNight,
    action: { type: "chooseWinner", team: undefined },
  },
])("$event ends all talks and open Talk Requests", ({ before, action }) => {
  const { play, view, peopleTalking } = talksAndRequestAfter(...before);

  play(action);

  expect(peopleTalking()).toEqual([]);
  expect(view("ben").askedBy).toEqual([]);
});

const talkOfModerator = [theModerator, "anna"];
const talkOfPlayers = ["clara", "dora"];

test.each<{
  event: string; before: ModeratorAction[]; action: ModeratorAction; talks: PersonId[][];
}>([
  {
    event: "a game chosen before the first one", before: [], action: startingWith("day"),
    talks: [talkOfModerator, talkOfPlayers],
  },
  {
    event: "a winner entered by day", before: firstDay, action: winner,
    talks: [talkOfModerator, talkOfPlayers],
  },
  {
    event: "a new game by day", before: firstDay, action: newGame,
    talks: [talkOfModerator, talkOfPlayers],
  },
  {
    event: "a new game after a winner by night", before: winnerAtNight, action: newGame,
    talks: [talkOfModerator, talkOfPlayers],
  },
  {
    event: "a Nomination", before: firstDay,
    action: { type: "nominate", nominator: "ben", nominee: "anna" },
    talks: [talkOfModerator, talkOfPlayers],
  },
  {
    event: "a death by night", before: firstNight,
    action: { type: "changeLife", seat: "anna", life: "dead" },
    talks: [talkOfModerator],
  },
])("$event ends neither a talk nor a Talk Request", ({ before, action, talks }) => {
  const { play, view, peopleTalking } = talksAndRequestAfter(...before);

  play(action);

  expect(peopleTalking()).toEqual(talks);
  expect(view("ben").askedBy).toEqual([theModerator]);
});

test("the dead talk like everyone else", () => {
  const { beginTalk, play, peopleTalking } = talksAmong("anna", "ben");
  play(...firstDay, { type: "changeLife", seat: "anna", life: "dead" });

  beginTalk("anna", "ben");

  expect(peopleTalking()).toEqual([["anna", "ben"]]);
});

test.each([
  { event: "has no page any more", happens: "losePage" },
  { event: "opens a later page", happens: "openLaterPage" },
] as const)(
  "a Player who $event is out of their talk, and all their Talk Requests and refusals are gone",
  ({ happens }) => {
    const table = talksOfTwoPairs();
    const { ask, decline, view, peopleTalking } = table;
    ask("anna", "emil");
    ask("emil", "anna");
    ask("finn", "anna");
    decline("anna", "finn");

    table[happens]("anna");

    expect(peopleTalking()).toEqual([["ben"], ["clara", "dora"]]);
    expect(view("emil")).toMatchObject({ askedBy: [], asked: [] });
    expect(view("finn").declinedBy).toEqual([]);
  },
);

test("the Moderator stays alone in a talk until no page is left", () => {
  const { beginTalk, losePage, peopleTalking } = talksAmong("anna", "ben");
  beginTalk(theModerator, "anna");

  losePage("anna");

  expect(peopleTalking()).toEqual([[theModerator]]);

  losePage("ben");

  expect(peopleTalking()).toEqual([]);
});

/** Tells that there is no direct connection between the two, who are in the same talk. */
function separate({ act, talkIdOf }: ReturnType<typeof talksAmong>, by: PersonId, from: PersonId) {
  const talk = talkIdOf(by);
  act(by, { type: "reportSeparation", talk, from });
}

test("the only two in a talk return to the table when they are separated", () => {
  const table = talksAmong("anna", "ben");
  table.beginTalk("anna", "ben");

  separate(table, "anna", "ben");

  expect(table.peopleTalking()).toEqual([]);
});

test("whoever is separated from everyone else in the talk returns to the table, the others go on", () => {
  const table = talksAmong("anna", "ben", "clara");
  const { beginTalk, view, peopleTalking } = table;
  beginTalk("anna", "ben");
  beginTalk("anna", "clara");

  separate(table, "anna", "ben");

  expect(peopleTalking()).toEqual([["anna", "ben", "clara"]]);
  expect(view("anna").ownTalk?.separatedFrom).toEqual(["ben"]);
  expect(view("ben").ownTalk?.separatedFrom).toEqual(["anna"]);
  expect(view("clara").ownTalk?.separatedFrom).toEqual([]);

  separate(table, "clara", "anna");

  expect(peopleTalking()).toEqual([["ben", "clara"]]);
  expect(view("ben").ownTalk?.separatedFrom).toEqual([]);
});

test.each([
  { event: "leaves", happens: "leave" },
  { event: "has no page any more", happens: "losePage" },
] as const)(
  "two separated people return to the table as soon as the third $event", ({ happens }) => {
    const table = talksAmong("anna", "ben", "clara");
    table.beginTalk("anna", "ben");
    table.beginTalk("anna", "clara");
    separate(table, "anna", "ben");

    table[happens]("clara");

    expect(table.peopleTalking()).toEqual([]);
  },
);

test("two separated people hear each other again once one has left and joined anew", () => {
  const table = talksAmong("anna", "ben", "clara");
  const { beginTalk, leave, view } = table;
  beginTalk("anna", "ben");
  beginTalk("anna", "clara");
  separate(table, "anna", "ben");

  leave("anna");
  beginTalk("anna", "clara");

  expect(view("ben").ownTalk).toMatchObject({
    people: ["ben", "clara", "anna"], separatedFrom: [],
  });
});

test("only a report from the running talk about someone else in it separates anyone", () => {
  const { act, beginTalk, leave, talkIdOf, view } = talksAmong("anna", "ben", "clara", "dora");
  beginTalk("anna", "ben");
  const earlier = talkIdOf("anna");
  leave("anna");
  leave("ben");
  beginTalk("anna", "ben");
  beginTalk("anna", "clara");
  const talk = talkIdOf("anna");

  act("anna", { type: "reportSeparation", talk: earlier, from: "ben" });
  act("anna", { type: "reportSeparation", talk, from: "dora" });
  act("anna", { type: "reportSeparation", talk, from: "anna" });
  act("dora", { type: "reportSeparation", talk, from: "anna" });

  for (const person of ["anna", "ben", "clara"]) {
    expect(view(person).ownTalk?.separatedFrom).toEqual([]);
  }
});

test("a talk of only the Moderator and someone their page does not reach never begins, and other Talk Requests stay open", () => {
  const { ask, beginTalk, missConnectionTo, play, view, peopleTalking } =
    talksAmong("anna", "ben");
  play(...firstNight);
  missConnectionTo("anna");
  ask(theModerator, "ben");

  beginTalk(theModerator, "anna");

  expect(peopleTalking()).toEqual([]);
  expect(view(theModerator).asked).toEqual(["ben"]);
});

test("by night the talk ends for all once the Moderator reaches nobody in it any more", () => {
  const { beginTalk, missConnectionTo, play, view, peopleTalking } = talksAmong("anna", "ben");
  play(...firstNight);
  beginTalk(theModerator, "anna");
  beginTalk(theModerator, "ben");

  missConnectionTo("anna");

  expect(peopleTalking()).toEqual([[theModerator, "anna", "ben"]]);
  expect(view("anna").ownTalk?.separatedFrom).toEqual([theModerator]);

  missConnectionTo("anna", "ben");

  expect(peopleTalking()).toEqual([]);
});

test("a connection of the Moderator that is back separates for the rest of the talk, but no later one", () => {
  const { beginTalk, leave, missConnectionTo, view } = talksAmong("anna", "ben");
  beginTalk("anna", "ben");
  beginTalk("anna", theModerator);
  missConnectionTo("ben");

  missConnectionTo();

  expect(view(theModerator).ownTalk?.separatedFrom).toEqual(["ben"]);

  leave(theModerator);
  beginTalk("anna", theModerator);

  expect(view(theModerator).ownTalk?.separatedFrom).toEqual([]);
});

test.each<{ time: string; before: ModeratorAction[] }>([
  { time: "day", before: firstDay },
  { time: "night", before: firstNight },
])("by $time an action that changes nothing returns the same object", ({ before }) => {
  const table = talksAmong("anna", "ben", "clara");
  const { act, ask, accept, decline, beginTalk, leave, pass, play, talkIdOf, now } = table;
  play(...before);
  beginTalk(theModerator, "anna");
  beginTalk(theModerator, "ben");
  const talk = talkIdOf("anna");
  const unchanged = now();

  leave("clara");
  act("clara", { type: "join", talk });
  act(theModerator, { type: "join", talk });
  act("clara", { type: "withdraw", to: "anna" });
  accept("clara", "anna");
  decline("clara", "anna");
  ask("anna", "ben");
  act("anna", { type: "reportSeparation", talk, from: "clara" });
  pass(1_000);

  expect(now()).toBe(unchanged);
});

test("news that changes nothing returns the same object", () => {
  const { missConnectionTo, losePage, play, now } = talksAmong("anna", "ben");
  play(...firstDay);
  missConnectionTo("anna");
  const unchanged = now();

  missConnectionTo("anna");
  losePage("nobody");

  expect(now()).toBe(unchanged);
});
