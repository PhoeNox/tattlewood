// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { ATTEMPT_LIMIT_MS, RETRY_PAUSE_MS } from "../media/steadyLink";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { act, admitEveryone, cuttable, showRoles, tableOf, turnOn } from "./mediaTable.fixtures";
import { emptyPlayerStorage, playerOf } from "./sessions.fixtures";
import {
  answer, arrivingAt, ask, beginTalk, nothing, peopleTalking, seatOf, speakersFor,
  tableWithEverythingOn, talk, withheld,
} from "./talkTable.fixtures";

type Table = Awaited<ReturnType<typeof tableWithEverythingOn>>;

async function breakBetween({ media }: Pick<Table, "media">, person: string, other: string) {
  media.breakLinksBetween(person, other);
  await everythingDelivered();
}

/** Anna, Ben and Clara are in a talk, and the Moderator is at the table. */
async function tableWithTalkOfThree() {
  const table = await tableWithEverythingOn();
  await beginTalk(table.anna, table.ben);
  await beginTalk(table.anna, table.clara);
  return table;
}

test("when the connection between the only two in a talk breaks, both are at the table", async () => {
  const table = await tableWithEverythingOn();
  const { anna, ben, moderator, media, sent, pass } = table;
  await beginTalk(anna, ben);

  await breakBetween(table, "Anna", "Ben");

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks).ownTalk).toBeUndefined();
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);

  await pass(RETRY_PAUSE_MS);

  expect(arrivingAt(media, "Ben", "Anna")).toEqual(sent.annas);
});

test("two of three whose connection breaks stay in the talk, and nothing flows between them once it is back", async () => {
  const table = await tableWithTalkOfThree();
  const { anna, ben, clara, moderator, media, sent, pass } = table;

  await breakBetween(table, "Anna", "Ben");

  const people = [seatOf(anna), seatOf(ben), seatOf(clara)];
  expect(get(anna.talks).ownTalk).toMatchObject({ people, separatedFrom: [seatOf(ben)] });
  expect(get(ben.talks).ownTalk).toMatchObject({ people, separatedFrom: [seatOf(anna)] });
  expect(get(clara.talks).ownTalk).toMatchObject({ people, separatedFrom: [] });
  expect(get(moderator.talks).running).toEqual([{ id: get(anna.talks).ownTalk?.id, people }]);

  await pass(RETRY_PAUSE_MS);
  media.microphones.forEach(({ speak }) => speak(true));
  await everythingDelivered();

  expect(get(anna.mesh.others).map(({ connection }) => connection))
    .toEqual(["connected", "connected", "connected"]);
  for (const [at, from] of [["Anna", "Ben"], ["Ben", "Anna"]]) {
    expect(arrivingAt(media, at, from)).toEqual(nothing);
    const told = media.arriving(at, from)?.told ?? [];
    expect(told.filter(({ speaking, sendsPicture }) => speaking || sendsPicture)).toEqual([]);
  }
  expect(speakersFor(anna).heard).toEqual([seatOf(clara)]);
  expect(arrivingAt(media, "Ben", "Clara")).toEqual(sent.claras);
  expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);

  await talk(anna, { type: "leave" });
  await beginTalk(anna, clara);

  expect(get(ben.talks).ownTalk).toMatchObject({ separatedFrom: [] });
  expect(arrivingAt(media, "Anna", "Ben")).toEqual(sent.bens);
  expect(arrivingAt(media, "Ben", "Anna")).toEqual(sent.annas);
});

test("whoever has lost the connection to everyone else in the talk is at the table, the others go on", async () => {
  const table = await tableWithTalkOfThree();
  const { anna, ben, clara, moderator } = table;

  await breakBetween(table, "Anna", "Ben");
  await breakBetween(table, "Anna", "Clara");

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(moderator)).toEqual([[seatOf(ben), seatOf(clara)]]);
  expect(get(ben.talks).ownTalk).toMatchObject({ separatedFrom: [] });
});

test.each<{ event: string; go: (table: Table) => Promise<void> | void }>([
  { event: "leaves", go: ({ clara }: Table) => talk(clara, { type: "leave" }) },
  { event: "loses the game connection", go: ({ clara }: Table) => clara.close() },
  {
    event: "is no longer at the table",
    go: ({ clara, moderator }: Table) =>
      act(moderator, { type: "deleteSeat", seat: seatOf(clara) }),
  },
])("two without a connection are at the table as soon as the third $event", async ({ go }) => {
  const table = await tableWithTalkOfThree();
  const { anna, ben, moderator } = table;
  await breakBetween(table, "Anna", "Ben");

  await go(table);
  await everythingDelivered();

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks).ownTalk).toBeUndefined();
});

test("two without a connection when one of them joins do not hear each other for the rest of the talk", async () => {
  const table = await tableWithEverythingOn();
  const { anna, ben, moderator, media, sent, pass } = table;
  await breakBetween(table, "Moderator", "Ben");
  await beginTalk(anna, ben);

  await beginTalk(anna, moderator);

  expect(get(moderator.talks).ownTalk).toMatchObject({ separatedFrom: [seatOf(ben)] });
  expect(get(ben.talks).ownTalk).toMatchObject({ separatedFrom: [theModerator] });

  await pass(RETRY_PAUSE_MS);

  expect(arrivingAt(media, "Moderator", "Ben")).toEqual(nothing);
  expect(arrivingAt(media, "Ben", "Moderator")).toEqual(nothing);
  expect(arrivingAt(media, "Anna", "Moderator")).toEqual(sent.moderators);
});

test("between only two without a connection no talk comes about", async () => {
  const table = await tableWithEverythingOn();
  const { anna, ben, moderator } = table;
  await breakBetween(table, "Anna", "Ben");
  await breakBetween(table, "Anna", "Moderator");

  await beginTalk(anna, ben);
  await beginTalk(moderator, anna);

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(anna.talks).ownTalk).toBeUndefined();
});

test("without a connection to the Moderator a talk with them reaches no page, not even for a moment", async () => {
  const table = await tableWithEverythingOn();
  const { anna, moderator } = table;
  await breakBetween(table, "Moderator", "Anna");
  await ask(moderator, anna);
  const talksShown: unknown[] = [];
  [moderator, anna].forEach(({ talks }) =>
    talks.subscribe(({ ownTalk }) => talksShown.push(ownTalk)));

  await answer(anna, moderator, true);

  expect(get(moderator.talks).asked).toEqual([]);
  expect(talksShown.filter((ownTalk) => ownTalk !== undefined)).toEqual([]);
});

test("a break is not forgiven while the next attempt runs", async () => {
  const table = await tableWithTalkOfThree();
  const { anna, ben, clara, moderator, media, pass } = table;
  media.block(true);
  await breakBetween(table, "Anna", "Ben");
  await pass(RETRY_PAUSE_MS);
  const toBen = get(anna.mesh.others).find(({ presence }) => presence.seat === seatOf(ben));
  expect(toBen?.connection).toBe("connecting");

  await talk(ben, { type: "leave" });
  await beginTalk(ben, clara);

  expect(get(ben.talks).ownTalk).toMatchObject({ separatedFrom: [seatOf(anna)] });

  await talk(clara, { type: "leave" });

  expect(peopleTalking(moderator)).toEqual([]);
});

/** Anna and Ben talk while the first attempt to connect Ben's page with the others still runs. */
async function talkDuringFirstAttempt() {
  const table = await tableOf("Anna");
  const { room, media, clock, moderator, players: [anna] } = table;
  const { room: line, hold, letThrough } = withheld(room.join(), "signal");
  hold();
  const ben = playerOf(line, "Ben", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await turnOn(anna, "microphone");
  await turnOn(ben, "microphone");
  await beginTalk(anna, ben);
  return { ...table, anna, ben, letThrough };
}

test("a talk that begins while the first attempt to connect runs goes on, with sound once it stands", async () => {
  const { anna, ben, media, letThrough } = await talkDuringFirstAttempt();
  expect(media.arriving("Ben", "Anna")).toBeUndefined();

  await letThrough();

  const [annas, bens] = media.microphones.map(({ sound }) => sound);
  expect(get(anna.talks).ownTalk).toMatchObject({ separatedFrom: [] });
  expect(get(ben.talks).ownTalk?.people).toEqual([seatOf(anna), seatOf(ben)]);
  expect(arrivingAt(media, "Ben", "Anna").sound).toBe(annas);
  expect(arrivingAt(media, "Anna", "Ben").sound).toBe(bens);
});

test("a talk of two is over once the first attempt to connect them has failed", async () => {
  const { anna, ben, moderator, pass } = await talkDuringFirstAttempt();
  expect(peopleTalking(moderator)).toEqual([[seatOf(anna), seatOf(ben)]]);

  await pass(ATTEMPT_LIMIT_MS);

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(ben.talks).ownTalk).toBeUndefined();
});

test("by night the talk ends for all once the Moderator has lost the connection to everyone in it", async () => {
  const table = await tableWithEverythingOn();
  const { anna, ben, moderator } = table;
  await showRoles(moderator);
  await beginTalk(moderator, anna);
  await beginTalk(moderator, ben);

  await breakBetween(table, "Moderator", "Anna");

  expect(get(moderator.talks).ownTalk?.people).toHaveLength(3);

  await breakBetween(table, "Moderator", "Ben");

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(get(ben.talks).ownTalk).toBeUndefined();
});

test("whoever is back at the table for want of a connection keeps their other open Talk Requests", async () => {
  const table = await tableWithEverythingOn();
  const { anna, ben, clara, moderator } = table;
  await showRoles(moderator);
  await breakBetween(table, "Moderator", "Anna");
  for (const player of [anna, ben, clara]) await ask(moderator, player);

  await answer(anna, moderator, true);

  expect(get(moderator.talks).ownTalk).toBeUndefined();
  expect(get(moderator.talks).asked).toEqual([seatOf(ben), seatOf(clara)]);

  await answer(ben, moderator, true);
  await breakBetween(table, "Moderator", "Ben");
  await answer(clara, moderator, true);

  expect(peopleTalking(moderator)).toEqual([[theModerator, seatOf(clara)]]);
});

test("only a report from the running talk about someone in it separates anyone", async () => {
  const { anna, ben, clara, moderator } = await tableWithEverythingOn();
  await beginTalk(anna, ben);
  const { id: earlier } = get(anna.talks).ownTalk!;
  await talk(anna, { type: "leave" });
  await talk(ben, { type: "leave" });
  await beginTalk(anna, ben);
  const { id } = get(anna.talks).ownTalk!;

  await talk(anna, { type: "reportSeparation", talk: earlier, from: seatOf(ben) });
  await talk(anna, { type: "reportSeparation", talk: id, from: seatOf(clara) });
  await talk(anna, { type: "reportSeparation", talk: id, from: seatOf(anna) });
  await talk(clara, { type: "reportSeparation", talk: id, from: seatOf(anna) });

  expect(peopleTalking(moderator)).toEqual([[seatOf(anna), seatOf(ben)]]);
});

test.each(["closes", "reloads"] as const)(
  "when the Moderator %s the page, all talks end and Players may find each other at the table",
  async (event) => {
    const { moderator, anna, ben, media, sent, host, pass } = await tableWithEverythingOn();
    await beginTalk(anna, ben);

    moderator.close();
    if (event === "reloads") host();
    await pass(RETRY_PAUSE_MS);

    for (const player of [anna, ben]) {
      expect(get(player.talks).ownTalk).toBeUndefined();
      expect(get(player.talks).running ?? []).toEqual([]);
    }
    expect(arrivingAt(media, "Clara", "Anna")).toEqual(sent.annas);
  },
);

/** The Moderator, with everything on, talks with Anna and Ben, and Clara is at the table. */
async function moderatorTalkingWithTwo() {
  const table = await tableOf("Anna", "Ben", "Clara");
  const { moderator, players: [anna, ben, clara], storages: [storage] } = table;
  await turnOn(moderator, "camera", "microphone");
  await beginTalk(moderator, anna);
  await beginTalk(moderator, ben);
  return { ...table, anna, ben, clara, storage };
}

type TalkWithTwo = Awaited<ReturnType<typeof moderatorTalkingWithTwo>>;

test.each<{ event: string; go: (table: TalkWithTwo) => Promise<void> | void }>([
  {
    event: "reloads the page",
    go: ({ anna, join, storage }: TalkWithTwo) => {
      anna.close();
      join("Anna", storage);
    },
  },
  {
    event: "opens a later tab",
    go: ({ clock, join, storage }: TalkWithTwo) => {
      clock.advance(1);
      join("Anna", storage);
    },
  },
  {
    event: "loses the Seat",
    go: ({ anna, moderator }: TalkWithTwo) =>
      act(moderator, { type: "deleteSeat", seat: seatOf(anna) }),
  },
  {
    event: "loses the Seat to someone else",
    go: async ({ anna, join, moderator }: TalkWithTwo) => {
      const seat = seatOf(anna);
      join("Dora");
      await everythingDelivered();
      get(moderator.arrivals).forEach(({ id }) => moderator.admit(id, seat));
    },
  },
])("whoever $event is out of the talk and gets nothing from it, while the others stay", async ({ go }) => {
  const table = await moderatorTalkingWithTwo();
  const { moderator, anna, ben, clara, media, pass } = table;
  expect(arrivingAt(media, "Anna", "Moderator").sound).toBeDefined();

  await go(table);
  await pass(RETRY_PAUSE_MS);

  expect(get(anna.talks).ownTalk).toBeUndefined();
  expect(peopleTalking(clara)).toEqual([[theModerator, seatOf(ben)]]);
  expect(get(moderator.talks).ownTalk).toMatchObject({ separatedFrom: [] });
  for (const outside of ["Anna", "Dora"]) {
    expect(arrivingAt(media, outside, "Moderator")).toEqual(nothing);
  }
});

test("the Moderator stays alone in the talk when the only other one opens a later tab", async () => {
  const { moderator, players: [anna], storages, clock, join } = await tableOf("Anna");
  await beginTalk(moderator, anna);
  clock.advance(1);

  join("Anna", storages[0]);
  await everythingDelivered();

  expect(peopleTalking(moderator)).toEqual([[theModerator]]);
});

test("the Moderator stays alone in the talk when the only other one drops out, until no page is left", async () => {
  const { moderator, players: [ben], room, media, clock } = await tableOf("Ben");
  const { room: line, cut } = cuttable(room.join());
  const anna = playerOf(line, "Anna", emptyPlayerStorage(), clock, media);
  await everythingDelivered();
  await admitEveryone(moderator);
  await beginTalk(moderator, anna);

  cut();
  await everythingDelivered();

  expect(peopleTalking(moderator)).toEqual([[theModerator]]);

  ben.close();
  await everythingDelivered();

  expect(peopleTalking(moderator)).toEqual([]);
  expect(get(moderator.talks).ownTalk).toBeUndefined();
});
