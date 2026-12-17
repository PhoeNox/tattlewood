// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { islandPair } from "../content/testing/islandContent";
import { emptyGameStorage, fakeClock, moderatorOf, playerOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function tableOfThree() {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), storage, clock);
  const players = ["Anna", "Ben", "Clara"].map((name) => playerOf(room.join(), name));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const seats = get(moderator.game).seats.map((seat) => seat.id);
  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "nominate", nominator: seats[0], nominee: seats[1] });
  moderator.act({ type: "startVote", pace: 3000 });
  await everythingDelivered();
  return { room, storage, clock, moderator, players, seats };
}

test("the pointer moves at its pace, everyone sees it at the same Seat, and it locks votes", async () => {
  const { clock, moderator, players, seats } = await tableOfThree();
  const [anna, , clara] = seats;
  const pointers = () => players.map((player) => get(player.view)?.nomination?.pointer?.at);

  clock.advance(2999);
  await everythingDelivered();
  expect(pointers()).toEqual([undefined, undefined, undefined]);

  clock.advance(1);
  await everythingDelivered();
  expect(pointers()).toEqual([clara, clara, clara]);

  players[2].act({ type: "raiseHand", raised: true });
  players[0].act({ type: "raiseHand", raised: true });
  await everythingDelivered();
  clock.advance(3000);
  await everythingDelivered();
  expect(pointers()).toEqual([anna, anna, anna]);
  expect(get(players[0].view)?.nomination?.hands).toEqual([anna]);

  clock.advance(6000);
  await everythingDelivered();
  expect(get(players[1].view)?.nomination).toMatchObject({ state: "closed", votes: 1 });
  expect(get(moderator.game).nominations?.[0].state).toBe("closed");
});

test("ending the pointer early stops it, and the vote does not count", async () => {
  const { clock, moderator, players } = await tableOfThree();
  clock.advance(3000);
  players[2].act({ type: "raiseHand", raised: true });
  await everythingDelivered();

  moderator.act({ type: "abortVote" });
  clock.advance(30000);
  await everythingDelivered();

  expect(get(players[0].view)?.nomination).toMatchObject({ state: "entered", hands: [] });
  expect(get(moderator.game).nominations?.[0].state).toBe("entered");
});

test("a pointer running when the Moderator leaves the Room keeps no game", async () => {
  const { storage, clock, moderator } = await tableOfThree();

  moderator.leave();
  clock.advance(30000);

  expect(storage.game()).toBeUndefined();
});

test("after a reload of the Moderator the pointer continues from the same Seat", async () => {
  const { room, storage, clock, moderator, seats } = await tableOfThree();
  const [anna, , clara] = seats;
  clock.advance(3000);
  moderator.close();
  clock.advance(30000);

  const reloadedClock = fakeClock();
  const reloaded = moderatorOf(room.host(), storage, reloadedClock);
  await everythingDelivered();
  expect(get(reloaded.game).nominations?.[0].pointer?.reached).toEqual([clara]);

  reloadedClock.advance(3000);
  await everythingDelivered();
  expect(get(reloaded.game).nominations?.[0].pointer?.reached).toEqual([clara, anna]);
});
