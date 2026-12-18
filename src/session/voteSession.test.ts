// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { islandPair, votingAllAtOnce } from "../content/testing/islandContent";
import { moderatorOf, playerOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("each Player raises only their own hand, and everyone sees the hands, the count and a spent last vote", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const players = ["Anna", "Ben", "Clara"].map((name) => playerOf(room.join(), name));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const [anna, ben, clara] = get(moderator.game).seats.map((seat) => seat.id);
  const { rulebook, roleSet } = islandPair();
  moderator.act({ type: "chooseGame", rulebook: votingAllAtOnce(rulebook), roleSet });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "changeLife", seat: clara, life: "dead" });
  moderator.act({ type: "nominate", nominator: anna, nominee: ben });
  moderator.act({ type: "startVote", pace: 1000 });
  await everythingDelivered();

  players[1].act({ type: "raiseHand", raised: true });
  players[2].act({ type: "raiseHand", raised: true });
  await everythingDelivered();

  const expected = {
    nominatorName: "Anna",
    nomineeName: "Ben",
    state: "voting",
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
