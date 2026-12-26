// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { nothingOfChats } from "../chat/chatsView";
import { createRoomIdentity } from "../connection/invitation";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { PeerLink } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { everythingDelivered, fakeClock } from "../shared/fakeClock.fixtures";
import { writable } from "../shared/readable";
import { noNotes } from "../table/privateNotes";
import { FAREWELL_LIMIT_MS } from "./seatLinks";
import {
  emptyGameStorage, emptyPlayerStorage, helloOf, moderatorOf, playerOf,
} from "./sessions.fixtures";

test("a Moderator who leaves the Room closes it for every Player, and no browser keeps it", async () => {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  gameStorage.keepRoom(createRoomIdentity());
  const moderator = moderatorOf(room.host(), gameStorage);
  const annaStorage = emptyPlayerStorage();
  const anna = playerOf(room.join(), "Anna", annaStorage);
  playerOf(room.join(), "Ben");
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const dora = playerOf(room.join(), "Dora");
  await everythingDelivered();
  const [, ben] = get(moderator.game).seats.map((seat) => seat.id);
  anna.note({ seat: ben, addNote: "Watches the harbour" });
  anna.write("table", "Good evening");
  await everythingDelivered();
  expect(gameStorage.chats()?.messages).toHaveLength(1);

  moderator.leave();
  await everythingDelivered();

  expect([anna, dora].map((player) => get(player.state))).toEqual(["roomClosed", "roomClosed"]);
  expect(get(anna.notes)).toEqual(noNotes);
  expect(get(anna.chats)).toEqual(nothingOfChats);
  expect(annaStorage.seat()).toBeUndefined();
  expect(annaStorage.notes()).toBeUndefined();
  expect(gameStorage.room()).toBeUndefined();
  expect(gameStorage.game()).toBeUndefined();
  expect(gameStorage.seatProofs()).toEqual({});
  expect(gameStorage.chats()).toBeUndefined();

  const later = moderatorOf(room.host(), emptyGameStorage());
  await everythingDelivered();
  expect(get(later.arrivals)).toEqual([]);
});

test("a Player whose link opens just after the Moderator left is told the Room is closed", async () => {
  const room = inMemoryRoom();
  const hosted = room.host();
  let welcome: (link: PeerLink) => void = () => {};
  const moderator = moderatorOf({ ...hosted, onArrival: (listener) => (welcome = listener) });
  const anna = playerOf(room.join(), "Anna");

  moderator.leave();
  hosted.onArrival(welcome);
  await everythingDelivered();

  expect(get(anna.state)).toBe("roomClosed");
});

test("a Player still hears that the Room is closed when the session is closed after leaving", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const anna = playerOf(room.join(), "Anna");
  await everythingDelivered();

  moderator.leave();
  moderator.close();
  await everythingDelivered();

  expect(get(anna.state)).toBe("roomClosed");
});

test("a seated Player gets nothing more after the news of the closed Room", async () => {
  const room = inMemoryRoom();
  const relay: TurnRelay = { url: "turn:one.example", username: "table", credential: "one" };
  const setting = writable<TurnRelay | undefined>(undefined);
  const moderator = moderatorOf(room.host(), undefined, undefined, undefined, setting);
  const link = await room.join().connect();
  const received: string[] = [];
  link.onMessage((text) => received.push((JSON.parse(text) as { type: string }).type));
  link.send(helloOf("Anna"));
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id);

  moderator.leave();
  setting.set(relay);
  await everythingDelivered();

  expect(received).toEqual(["seatProof", "view", "chats", "roster", "talks", "roomClosed"]);
});

test("the Moderator cuts the link of a Player who does not take the news of the closed Room", async () => {
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), emptyGameStorage(), clock);
  const link = await room.join().connect();
  const received: unknown[] = [];
  link.onMessage((text) => received.push(JSON.parse(text)));
  let isClosed = false;
  void link.closed.then(() => (isClosed = true));

  moderator.leave();
  clock.advance(FAREWELL_LIMIT_MS - 1);
  await everythingDelivered();
  expect(received).toEqual([{ type: "roomClosed" }]);
  expect(isClosed).toBe(false);

  clock.advance(1);
  await everythingDelivered();
  expect(isClosed).toBe(true);
});
