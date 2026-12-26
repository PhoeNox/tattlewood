// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { Clock } from "../shared/clock";
import { clockThatSleeps, clockWithLateTimers } from "../shared/fakeClock.fixtures";
import { cuttable, tableOf } from "./mediaTable.fixtures";
import { ATTEMPT_PAUSE_MS } from "./playerSession";
import {
  beginFirstDay, emptyPlayerStorage, noticesOn, playerOf, seatEveryone,
} from "./sessions.fixtures";
import { beginTalk, peopleTalking, withheld } from "./talkTable.fixtures";

const recalled = [{ kind: "recall" }, "gone"];

test("by day a Recall tells the Moderator and everyone with a Seat, stops the Timer and leaves the Private Talks as they are, and by night it tells nobody", async () => {
  const { moderator, players: [anna, ben], join, pass } = await tableOf("Anna", "Ben");
  beginFirstDay(moderator);
  const waiting = join("Clara");
  await beginTalk(anna, ben);
  const talking = peopleTalking(moderator);
  moderator.act({ type: "startTimer", minutes: 1, message: "Vote next" });
  await pass(0);
  const notices = [moderator, anna, ben, waiting].map(noticesOn);

  moderator.recall();
  await pass(60_000);

  expect(notices).toEqual([recalled, recalled, recalled, []]);
  expect(get(moderator.game).timer).toBeUndefined();
  expect(peopleTalking(moderator)).toEqual(talking);

  moderator.act({ type: "nextPhase" });
  moderator.recall();
  await pass(0);
  expect(notices).toEqual([recalled, recalled, recalled, []]);
});

test("a Player who is offline at a Recall is not told of it on returning", async () => {
  const { room, media, clock, moderator, pass } = await tableOf();
  const annas = cuttable(room.join());
  const anna = playerOf(annas.room, "Anna", emptyPlayerStorage(), clock, media);
  await pass(0);
  seatEveryone(moderator);
  beginFirstDay(moderator);
  await pass(0);
  const notices = [moderator, anna].map(noticesOn);

  annas.cut();
  await pass(0);
  moderator.recall();
  await pass(0);
  annas.letThrough();
  await pass(ATTEMPT_PAUSE_MS);

  expect(get(anna.state)).toBe("seated");
  expect(notices).toEqual([recalled, []]);
});

/** Its timers wait, while its steady clock goes on. */
function frozenTab(clock: Clock) {
  const page = clockWithLateTimers(clock, 3_600_000);
  return { clock: page, sleep: () => {}, wake: () => {} };
}

test.each([
  { away: "whose computer sleeps", pageOf: clockThatSleeps },
  { away: "whose tab is frozen", pageOf: frozenTab },
])("a Player $away at a Recall is told neither of it nor of the end of the Timer that it stopped, but of the next Recall", async ({ pageOf }) => {
  const { room, media, clock, moderator, pass } = await tableOf();
  const page = pageOf(clock);
  const annas = withheld(room.join(), "recall", "view");
  const anna = playerOf(annas.room, "Anna", emptyPlayerStorage(), page.clock, media);
  await pass(0);
  seatEveryone(moderator);
  beginFirstDay(moderator);
  moderator.act({ type: "startTimer", minutes: 1, message: "" });
  await pass(0);
  const notices = noticesOn(anna);
  const told = () => notices.filter((notice) => notice !== "gone");
  await pass(30_000);

  page.sleep();
  annas.hold();
  await pass(20_000);
  moderator.recall();
  await pass(12_000);
  page.wake();
  await annas.letThrough();
  await pass(5_000);
  expect(told()).toEqual([]);

  moderator.recall();
  await pass(0);
  moderator.close();
  await pass(5_000);
  expect(told()).toEqual([{ kind: "recall" }]);
});
