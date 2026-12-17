// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import type { Life } from "../table/life";
import type { PlayerView } from "../table/playerView";
import { moderatorOf, playerOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function aliveIn(view: PlayerView | undefined): boolean[] | undefined {
  return view?.seats.map((seat) => seat.alive);
}

test("a Pending Death changes nothing sent to the Players until the Moderator reveals it", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push(text));
  link.send(JSON.stringify({ type: "hello", playerName: "Anna" }));
  const ben = playerOf(room.join(), "Ben");
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const benSeat = get(moderator.game).seats[1].id;
  const changeLife = (life: Life) => moderator.act({ type: "changeLife", seat: benSeat, life });
  const lastReceived = received.at(-1);
  const receivedBefore = received.length;

  changeLife("pendingDeath");
  changeLife("alive");
  changeLife("pendingDeath");
  await everythingDelivered();

  const sentMeanwhile = received.slice(receivedBefore);
  expect(sentMeanwhile).toEqual([lastReceived, lastReceived, lastReceived]);
  expect(aliveIn(get(ben.view))).toEqual([true, true]);

  changeLife("dead");
  await everythingDelivered();
  const annaView = (JSON.parse(received.at(-1)!) as { view: PlayerView }).view;
  expect(aliveIn(annaView)).toEqual([true, false]);
  expect(aliveIn(get(ben.view))).toEqual([true, false]);

  changeLife("alive");
  await everythingDelivered();
  expect(received.at(-1)).toBe(lastReceived);
  expect(aliveIn(get(ben.view))).toEqual([true, true]);
});
