// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { tableOf } from "./mediaTable.fixtures";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import { beginFirstDay, castVote, hasVoted, moveHand } from "./sessions.fixtures";
import { beginTalk, seatOf, talk } from "./talkTable.fixtures";

function handsSeenBy(person: PlayerSession | ModeratorSession) {
  const seen = "view" in person ? get(person.view) : get(person.game);
  return seen?.raisedHands;
}

test("everyone sees all Hands in one order, also after a reload of either page, and no click lasts that the Moderator missed", async () => {
  const table = await tableOf("Anna", "Ben");
  const { moderator, players: [anna, ben], storages, host, join, pass } = table;
  const [annaSeat, benSeat] = [anna, ben].map(seatOf);

  moveHand(ben, true);
  await everythingDelivered();
  moveHand(moderator, true);
  moveHand(anna, true);
  await everythingDelivered();
  const order = [benSeat, theModerator, annaSeat];
  expect([moderator, anna, ben].map(handsSeenBy)).toEqual([order, order, order]);

  anna.close();
  moderator.close();
  await everythingDelivered();
  moveHand(ben, false);
  expect(handsSeenBy(ben)).toEqual(order);
  const reopened = host();
  const annasNewPage = join("Anna", storages[0]);
  await pass(5_000);

  expect([reopened, annasNewPage, ben].map(handsSeenBy)).toEqual([order, order, order]);
});

test("whoever enters a Private Talk by day has their Hand down until they raise it again at the table, while their vote stays", async () => {
  const { moderator, players: [anna, ben, clara] } = await tableOf("Anna", "Ben", "Clara");
  const [annaSeat, claraSeat] = [anna, clara].map(seatOf);
  for (const person of [anna, clara, moderator]) moveHand(person, true);
  await everythingDelivered();

  await beginTalk(anna, ben);
  await beginTalk(moderator, anna);
  expect(handsSeenBy(clara)).toEqual([claraSeat]);
  for (const person of [anna, moderator]) moveHand(person, true);
  await everythingDelivered();
  expect([anna, moderator, clara].map(handsSeenBy))
    .toEqual([[claraSeat], [claraSeat], [claraSeat]]);

  await talk(anna, { type: "leave" });
  expect(handsSeenBy(anna)).toEqual([claraSeat]);
  moveHand(anna, true);
  await everythingDelivered();
  expect(handsSeenBy(clara)).toEqual([claraSeat, annaSeat]);

  beginFirstDay(moderator);
  moderator.act({ type: "nominate", nominator: claraSeat, nominee: claraSeat });
  moderator.act({ type: "startVote", pace: 60_000 });
  await everythingDelivered();
  castVote(anna, true);
  await beginTalk(anna, ben);
  castVote(ben, true);
  await everythingDelivered();
  expect([anna, ben].map(hasVoted)).toEqual([true, true]);
});

test("by night a Hand goes down with a talk of the Moderator, and nobody outside is told why", async () => {
  const { moderator, players: [anna, ben] } = await tableOf("Anna", "Ben");
  beginFirstDay(moderator);
  moderator.act({ type: "nextPhase" });
  for (const person of [anna, ben]) moveHand(person, true);
  await everythingDelivered();
  const talksKnown = get(ben.talks);

  await beginTalk(moderator, anna);

  expect(handsSeenBy(ben)).toEqual([seatOf(ben)]);
  expect(get(ben.talks)).toEqual(talksKnown);
});
