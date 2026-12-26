// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { beginFirstDay, castVote, moderatorOf, playerOf, seatEveryone } from "./sessions.fixtures";

test("each Player raises only their own hand, and everyone sees the hands, the count and a spent last vote", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const players = ["Anna", "Ben", "Clara"].map((name) => playerOf(room.join(), name));
  await everythingDelivered();
  const [anna, ben, clara] = seatEveryone(moderator);
  const allAtOnce = votingAllAtOnce(islandPair().rulebook);
  beginFirstDay(moderator, allAtOnce);
  moderator.act({ type: "changeLife", seat: clara, life: "dead" });
  moderator.act({ type: "nominate", nominator: anna, nominee: ben });
  moderator.act({ type: "startVote", pace: 1000 });
  await everythingDelivered();

  castVote(players[1], true);
  castVote(players[2], true);
  await everythingDelivered();

  const expected = {
    nominator: anna,
    nominee: ben,
    nominatorName: "Anna",
    nomineeName: "Ben",
    state: "voting",
    attempt: 1,
    hands: [ben, clara],
    votes: 2,
    needed: 1,
  };
  expect(players.map((player) => get(player.view)?.nomination)).toEqual([
    expected,
    expected,
    expected,
  ]);
  expect(get(moderator.game).nominations?.[0].votes).toEqual([
    { seat: ben, raised: true, weight: 1 },
    { seat: clara, raised: true, weight: 1 },
  ]);

  const votersSeen = () =>
    players.map((player) => get(player.view)?.seats.map((seat) => seat.canVote));
  expect(votersSeen()).toEqual(players.map(() => [true, true, true]));

  moderator.act({ type: "closeVote" });
  await everythingDelivered();

  expect(votersSeen()).toEqual(players.map(() => [true, true, false]));
});
