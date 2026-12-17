// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import type { JoinedRoom } from "../connection/room";
import { noNotes } from "../table/privateNotes";
import { emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function recordingSent(room: JoinedRoom, sent: string[]): JoinedRoom {
  const connect = async () => {
    const link = await room.connect();
    return { ...link, send: (text: string) => (sent.push(text), link.send(text)) };
  };
  return { ...room, connect };
}

test("Guesses and notes stay with their Seat in the Player's browser and are never sent", async () => {
  const room = inMemoryRoom();
  const gameStorage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), gameStorage);
  const storage = emptyPlayerStorage();
  const sent: string[] = [];
  const anna = playerOf(recordingSent(room.join(), sent), "Anna", storage);
  ["Ben", "Clara"].forEach((name) => playerOf(room.join(), name));
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const [, ben, clara] = get(moderator.game).seats.map((seat) => seat.id);

  anna.note({ seat: ben, guess: "lantern-thief" });
  anna.note({ seat: clara, note: "Claims the tide turned twice" });
  anna.note({ seat: clara, guess: "tide-reader" });
  moderator.close();
  await everythingDelivered();
  moderatorOf(room.host(), gameStorage);
  await everythingDelivered();
  anna.close();
  const reloaded = playerOf(recordingSent(room.join(), sent), "Anna", storage);
  await everythingDelivered();

  const expected = {
    guesses: { [ben]: "lantern-thief", [clara]: "tide-reader" },
    notes: { [clara]: "Claims the tide turned twice" },
  };
  expect(get(anna.notes)).toEqual(expected);
  expect(get(reloaded.notes)).toEqual(expected);
  expect(get(reloaded.state)).toBe("seated");
  expect(sent).toHaveLength(3);
  const secrets = ["lantern-thief", "tide-reader", "tide turned"];
  secrets.forEach((secret) => expect(sent.join()).not.toContain(secret));
});

async function annaTakingNotes() {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const storage = emptyPlayerStorage();
  const anna = playerOf(room.join(), "Anna", storage);
  playerOf(room.join(), "Ben");
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const [own, ben] = get(moderator.game).seats.map((seat) => seat.id);
  anna.note({ seat: ben, guess: "lantern-thief" });
  anna.note({ seat: ben, note: "Watches the harbour" });
  return { room, moderator, storage, anna, own };
}

test("a Player whose Seat is deleted loses their Guesses and notes of that Room", async () => {
  const { moderator, storage, anna, own } = await annaTakingNotes();

  moderator.act({ type: "deleteSeat", seat: own });
  await everythingDelivered();

  expect(get(anna.state)).toBe("seatDeleted");
  expect(get(anna.notes)).toEqual(noNotes);
  expect(storage.notes().notes).toEqual(noNotes);
});

test("a Player whose Seat was deleted while away loses their Guesses and notes on return", async () => {
  const { room, moderator, storage, anna, own } = await annaTakingNotes();
  anna.close();
  await everythingDelivered();

  moderator.act({ type: "deleteSeat", seat: own });
  const annaAgain = playerOf(room.join(), "Anna", storage);
  await everythingDelivered();

  expect(get(annaAgain.state)).toBe("seatDeleted");
  expect(get(annaAgain.notes)).toEqual(noNotes);
  expect(storage.notes().notes).toEqual(noNotes);
});

test("a Player whose Seat goes to someone else loses their Guesses and notes too", async () => {
  const { room, moderator, storage, anna, own } = await annaTakingNotes();
  anna.close();
  playerOf(room.join(), "Dora");
  await everythingDelivered();

  moderator.admit(get(moderator.arrivals)[0].id, own);
  const annaAgain = playerOf(room.join(), "Anna", storage);
  await everythingDelivered();

  expect(get(annaAgain.state)).toBe("seatDeleted");
  expect(get(annaAgain.notes)).toEqual(noNotes);
  expect(storage.notes().notes).toEqual(noNotes);
});
