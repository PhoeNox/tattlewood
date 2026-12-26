// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { islandPair } from "../content/testing/islandContent";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import type { SeatId } from "../table/game";
import { noNotes } from "../table/privateNotes";
import type { ModeratorSession } from "./moderatorSession";
import { openOwnNotes } from "./ownNotes";
import { playerStorage } from "./playerStorage";
import {
  emptyGameStorage, emptyPlayerStorage, memoryStorage, moderatorOf, playerOf, recordingSent,
  tabsOfOneBrowser,
} from "./sessions.fixtures";

test("Guesses, a Bluff and notes stay in the Player's browser and are never sent", async () => {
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
  const [own, ben, clara] = get(moderator.game).seats.map((seat) => seat.id);

  anna.note({ seat: ben, guess: "lantern-thief" });
  anna.note({ seat: clara, addNote: "Claims the tide turned twice" });
  anna.note({ seat: clara, guess: "tide-reader" });
  anna.note({ seat: own, bluff: "goat-keeper" });
  moderator.close();
  await everythingDelivered();
  moderatorOf(room.host(), gameStorage);
  await everythingDelivered();
  anna.close();
  const reloaded = playerOf(recordingSent(room.join(), sent), "Anna", storage);
  await everythingDelivered();

  const expected = {
    guesses: { [ben]: "lantern-thief", [clara]: "tide-reader" },
    notes: { [clara]: [{ id: 1, text: "Claims the tide turned twice" }] },
    bluffs: { [own]: "goat-keeper" },
  };
  expect(get(anna.notes)).toEqual(expected);
  expect(get(reloaded.notes)).toEqual(expected);
  expect(get(reloaded.state)).toBe("seated");
  expect(sent.filter((text) => text.includes("hello"))).toHaveLength(3);
  const secrets = ["lantern-thief", "tide-reader", "goat-keeper", "tide turned"];
  secrets.forEach((secret) => expect(sent.join()).not.toContain(secret));
});

const watches = { id: 1, text: "Watches the harbour" };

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
  anna.note({ seat: ben, addNote: "Watches the harbour" });
  anna.note({ seat: own, bluff: "goat-keeper" });
  return { room, moderator, storage, anna, own };
}

test("two tabs of one Player keep the Guesses, the Bluff and the notes of both", () => {
  const openTab = tabsOfOneBrowser();
  const room = inMemoryRoom();
  const first = playerOf(room.join(), "Anna", openTab());
  const second = playerOf(room.join(), "Anna", openTab());

  first.note({ seat: "s2", guess: "lantern-thief" });
  second.note({ seat: "s3", addNote: "Watches the harbour" });
  first.note({ seat: "s1", bluff: "goat-keeper" });
  second.note({ seat: "s2", bluff: "tide-reader" });

  const both = {
    guesses: { s2: "lantern-thief" },
    notes: { s3: [watches] },
    bluffs: { s1: "goat-keeper", s2: "tide-reader" },
  };
  expect(get(first.notes)).toEqual(both);
  expect(get(second.notes)).toEqual(both);
  const later = playerOf(room.join(), "Anna", openTab());
  expect(get(later.notes)).toEqual(both);
});

test("a tab adds to what another tab has stored, even before it is told of the change", () => {
  const withoutEvents = emptyPlayerStorage();
  const room = inMemoryRoom();
  const first = playerOf(room.join(), "Anna", withoutEvents);
  const second = playerOf(room.join(), "Anna", withoutEvents);

  first.note({ seat: "s2", guess: "lantern-thief" });
  second.note({ seat: "s3", addNote: "Watches the harbour" });

  const both = { guesses: { s2: "lantern-thief" }, notes: { s3: [watches] } };
  expect(get(second.notes)).toEqual(both);
  expect(withoutEvents.notes()?.notes).toEqual(both);
});

test("a tab that hears late of a new game keeps what another tab has noted in it", async () => {
  const { room, moderator, storage, anna, own } = await annaTakingNotes();
  const joined = room.join();
  let reach = () => {};
  const reached = new Promise<void>((resolve) => (reach = resolve));
  const connect = () => reached.then(joined.connect);
  const lateTab = playerOf({ ...joined, connect }, "Anna", storage);
  moderator.act({ type: "newGame" });
  await everythingDelivered();
  anna.note({ seat: own, addNote: "Begins anew" });

  reach();
  await everythingDelivered();

  const ofNewGame = { guesses: {}, notes: { [own]: [{ id: 1, text: "Begins anew" }] } };
  expect(get(lateTab.state)).toBe("seated");
  expect(get(lateTab.notes)).toEqual(ofNewGame);
  expect(storage.notes()?.notes).toEqual(ofNewGame);
});

test("notes stored as one text for a Seat, without Bluffs, are taken over and take more", () => {
  const browser = memoryStorage();
  const guesses = { s2: "lantern-thief" };
  const stored = JSON.stringify({
    gameNumber: 1, notes: { guesses, notes: { s3: "Watches the harbour" } },
  });
  browser.write("tattlewood.notes.in-memory", stored);
  const storage = playerStorage(browser, "in-memory");
  const ownNotes = openOwnNotes(storage);
  expect(get(ownNotes.notes)).toEqual({ guesses, notes: { s3: [watches] } });

  ownNotes.followGame(1);
  ownNotes.note({ seat: "s3", addNote: "Doubts Ben" });
  ownNotes.note({ seat: "s1", bluff: "goat-keeper" });

  const notes = { s3: [watches, { id: 2, text: "Doubts Ben" }] };
  expect(get(ownNotes.notes)).toEqual({ guesses, notes, bluffs: { s1: "goat-keeper" } });
});

test("a tab keeps its notes when the Seat of another tab is deleted", async () => {
  const openTab = tabsOfOneBrowser();
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const first = playerOf(room.join(), "Anna", openTab());
  const second = playerOf(room.join(), "Anna", openTab());
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
  const [, duplicate] = get(moderator.game).seats.map((seat) => seat.id);
  first.note({ seat: "s2", guess: "lantern-thief" });

  moderator.act({ type: "deleteSeat", seat: duplicate });
  await everythingDelivered();
  expect(get(first.notes).guesses).toEqual({ s2: "lantern-thief" });
  first.note({ seat: "s3", addNote: "Watches the harbour" });

  expect(get(second.notes)).toEqual(noNotes);
  expect(get(first.notes)).toEqual({
    guesses: { s2: "lantern-thief" },
    notes: { s3: [watches] },
  });
});

test("a Player keeps the Seat but loses their Guesses and notes when another game is chosen", async () => {
  const { moderator, storage, anna, own } = await annaTakingNotes();
  const connected = get(moderator.connectedSeats);

  moderator.act({ type: "chooseGame", ...islandPair() });
  await everythingDelivered();

  expect(get(anna.notes)).toEqual(noNotes);
  expect(storage.notes()?.notes).toEqual(noNotes);
  expect(get(anna.state)).toBe("seated");
  expect(get(anna.view))
    .toMatchObject({ ownSeat: own, roleSet: { name: islandPair().roleSet.name } });
  expect(get(moderator.connectedSeats)).toEqual(connected);
  expect(connected.size).toBe(2);
});

test("a Player whose Seat is deleted loses their Guesses and notes of that Room", async () => {
  const { moderator, storage, anna, own } = await annaTakingNotes();

  moderator.act({ type: "deleteSeat", seat: own });
  await everythingDelivered();

  expect(get(anna.state)).toBe("seatDeleted");
  expect(get(anna.notes)).toEqual(noNotes);
  expect(storage.notes()).toBeUndefined();
});

test.each<[string, (moderator: ModeratorSession, own: SeatId) => void]>([
  ["the own Seat is deleted", (moderator, own) => moderator.act({ type: "deleteSeat", seat: own })],
  ["the Room is closed", (moderator) => moderator.leave()],
])("nothing can be noted any more once %s", async (_, end) => {
  const { moderator, storage, anna, own } = await annaTakingNotes();
  end(moderator, own);
  await everythingDelivered();

  anna.note({ seat: own, addNote: "Too late" });

  expect(get(anna.notes)).toEqual(noNotes);
  expect(storage.notes()).toBeUndefined();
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
  expect(storage.notes()).toBeUndefined();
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
  expect(storage.notes()).toBeUndefined();
});
