// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { ChatPartner } from "../chat/chats";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../media/inMemoryMedia.fixtures";
import type { Clock } from "../shared/clock";
import { everythingDelivered, fakeClock, passing } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { CHAT_LIMIT } from "./chatControls";
import {
  changedPage, chatOf, keptChatsOf, linesOf, readAlongOf, writeTo,
} from "./chatTable.fixtures";
import { act, admitEveryone, tableOf, withEachLink, type Person } from "./mediaTable.fixtures";
import {
  emptyGameStorage, emptyPlayerStorage, intercepted, moderatorOf, playerOf, recordingSent,
} from "./sessions.fixtures";
import { seatOf } from "./talkTable.fixtures";

/** Each message as "text: whether the person is told that the Moderator reads it". */
function flagsOf(person: Person, partner: ChatPartner) {
  return chatOf(person, partner).messages.map(({ text, readAlong }) => `${text}: ${readAlong}`);
}

/** A table where the test knows all that the browsers send each other. */
async function recordedTable(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const moderator = host();
  const direct: string[] = [];
  const network = withEachLink(media, (link) => ({
    ...link,
    onText: (listener) => link.onText((text) => {
      direct.push(text);
      listener(text);
    }),
  }));
  const sent: string[] = [];
  const received: string[] = [];
  const storages = names.map(() => emptyPlayerStorage());
  const join = (index: number) => {
    const recorded = recordingSent(room.join(), sent);
    const line = intercepted(recorded, (message, passOn) => {
      received.push(JSON.stringify(message));
      passOn();
    });
    return playerOf(line, names[index], storages[index], clock, network);
  };
  const players = names.map((_, index) => join(index));
  await everythingDelivered();
  await admitEveryone(moderator);
  const sentByModerator = () => received.join();
  const sentDirectly = () => direct.join();
  const batchesSent = () => sent.filter((text) => text.includes('"chatCopies"')).length;
  return {
    room, media, clock, pass: passing(clock), gameStorage, host, moderator, players, join,
    storages, sentByModerator, sentDirectly, batchesSent,
  };
}

test("while the Moderator reads along, they get what the two Players write to each other", async () => {
  const { moderator, players: [anna, ben] } = await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);

  await writeTo(anna, bensSeat, "I watch the harbour");
  await writeTo(ben, annasSeat, "Then I am your friend");

  expect(readAlongOf(moderator)).toEqual([
    "Anna to Ben: I watch the harbour", "Ben to Anna: Then I am your friend",
  ]);
  const flags = ["I watch the harbour: true", "Then I am your friend: true"];
  expect(flagsOf(anna, bensSeat)).toEqual(flags);
  expect(flagsOf(ben, annasSeat)).toEqual(flags);
});

test("copies written while the Moderator is offline are kept over a reload, and all of them reach them once on their return", async () => {
  const { moderator, players: [anna, ben], host, join, storages, pass, batchesSent } =
    await recordedTable("Anna", "Ben");
  const bensSeat = seatOf(ben);
  expect(chatOf(anna, bensSeat)).toMatchObject({ readAlong: true, copiesWait: false });
  moderator.close();
  await everythingDelivered();
  expect(chatOf(anna, bensSeat)).toMatchObject({ readAlong: true, copiesWait: true });

  const texts = Array.from({ length: CHAT_LIMIT.uses + 1 }, (_, index) => `message ${index + 1}`);
  await writeTo(anna, bensSeat, ...texts.slice(0, CHAT_LIMIT.uses));
  await pass(CHAT_LIMIT.milliseconds);
  await writeTo(anna, bensSeat, ...texts.slice(CHAT_LIMIT.uses));
  expect(batchesSent()).toBe(0);
  anna.close();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();
  const annaAgain = join(0);
  await everythingDelivered();

  const lines = texts.map((text) => `Anna to Ben: ${text}`);
  expect(readAlongOf(returned)).toEqual(lines);
  expect(batchesSent()).toBe(1);
  expect(chatOf(annaAgain, bensSeat).copiesWait).toBe(false);
  expect(keptChatsOf(storages[0])!.messages.filter(({ copyDue }) => copyDue)).toEqual([]);
  returned.close();
  await everythingDelivered();
  const later = host();
  await everythingDelivered();
  expect(batchesSent()).toBe(1);
  expect(readAlongOf(later)).toEqual(lines);
});

test("after an absence of the Moderator, whose computer has slept, the copies of both stand in the order of the confirmations", async () => {
  const { room, media, clock, gameStorage, players: [anna, ben], moderator, pass, sentDirectly,
    sentByModerator } = await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await pass(1_000);
  await writeTo(ben, annasSeat, "Good night");
  moderator.close();
  await pass(60_000);
  await writeTo(anna, bensSeat, "Are you awake?");
  await pass(60_000);
  await writeTo(ben, annasSeat, "I am");
  await pass(60_000);
  await writeTo(anna, bensSeat, "Then listen");

  const afterSleep: Clock = { ...clock, steadyNow: () => clock.steadyNow() - 180_000 };
  const returned = moderatorOf(room.host(), gameStorage, afterSleep, media);
  await everythingDelivered();

  expect(readAlongOf(returned)).toEqual([
    "Ben to Anna: Good night", "Anna to Ben: Are you awake?", "Ben to Anna: I am",
    "Anna to Ben: Then listen",
  ]);
  // nothing but the copy tells another browser when a message was confirmed
  expect(sentDirectly()).not.toMatch(/confirmedAt|"age"/);
  expect(sentByModerator()).not.toMatch(/confirmedAt|"age"/);
});

test("a batch of copies that the Moderator's browser refuses for the limit of messages is sent again, and copies take nothing from what a Player may write", async () => {
  const { moderator, players: [anna, ben, clara], pass, batchesSent } =
    await recordedTable("Anna", "Ben", "Clara");
  const [bensSeat, clarasSeat] = [ben, clara].map(seatOf);
  for (let index = 0; index < CHAT_LIMIT.uses; index += 1) {
    await writeTo(anna, bensSeat, `message ${index}`);
  }

  await writeTo(anna, clarasSeat, "Do they see this?");
  await writeTo(anna, clarasSeat, "And this?");
  await writeTo(anna, theModerator, "May I ask?");
  expect(linesOf(moderator, seatOf(anna))).toEqual(["Anna: May I ask?"]);
  expect(readAlongOf(moderator)).toHaveLength(CHAT_LIMIT.uses);
  expect(batchesSent()).toBe(CHAT_LIMIT.uses + 1);

  await pass(CHAT_LIMIT.milliseconds);
  expect(readAlongOf(moderator).slice(CHAT_LIMIT.uses)).toEqual([
    "Anna to Clara: Do they see this?", "Anna to Clara: And this?",
  ]);
});

test("copies of another game, or of one to a person who has left their Seat, do not count and are not asked for again", async () => {
  const table = await tableOf("Ben");
  const { room, moderator, players: [ben] } = table;
  const bensSeat = seatOf(ben);
  const { received, say } = await changedPage(table, "Clara");
  await admitEveryone(moderator);
  const { gameNumber } = get(moderator.game);
  const copyTo = (handOvers: number) => {
    const text = `to hand-over ${handOvers}`;
    return { id: crypto.randomUUID(), to: bensSeat, handOvers, text, age: 0 };
  };
  const toBenInTime = copyTo(0);
  await say({ type: "chatCopies", gameNumber, messages: [toBenInTime] });
  expect(readAlongOf(moderator)).toEqual(["Clara to Ben: to hand-over 0"]);
  const newcomer = playerOf(room.join(), "Dora", emptyPlayerStorage(), table.clock, table.media);
  ben.close();
  await everythingDelivered();
  moderator.admit(get(moderator.arrivals)[0].id, bensSeat);
  await everythingDelivered();
  expect(seatOf(newcomer)).toBe(bensSeat);
  expect(readAlongOf(moderator)).toEqual([]);
  const [toBen, toDora, ofTheGameBefore] = [copyTo(0), copyTo(1), copyTo(1)];

  await say({ type: "chatCopies", gameNumber, messages: [toBen, toDora] });
  await say({ type: "chatCopies", gameNumber: gameNumber - 1, messages: [ofTheGameBefore] });

  expect(readAlongOf(moderator)).toEqual(["Clara to Dora: to hand-over 1"]);
  const taken = received.filter((message) => message.type === "chatCopiesTaken");
  expect(taken.map(({ ids }) => ids)).toEqual(
    [[toBenInTime.id], [toBen.id, toDora.id], [ofTheGameBefore.id]],
  );
});

test("the Moderator keeps the copies over a reload until a new game, apart from their own Chats, and sends them to no page", async () => {
  const { moderator, players: [anna, ben], gameStorage, host, sentByModerator } =
    await recordedTable("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  await writeTo(anna, theModerator, "May I ask?");
  await writeTo(anna, bensSeat, "I watch the harbour");

  moderator.markRead(annasSeat);
  expect(chatOf(moderator, annasSeat).unread).toBe(0);
  expect(chatOf(moderator, annasSeat).readAlong).toBeUndefined();
  expect(linesOf(moderator, annasSeat)).toEqual(["Anna: May I ask?"]);
  expect(linesOf(moderator, bensSeat)).toEqual([]);
  moderator.close();
  await everythingDelivered();
  const returned = host();
  await everythingDelivered();

  expect(readAlongOf(returned)).toEqual(["Anna to Ben: I watch the harbour"]);
  expect(chatOf(returned, annasSeat).unread).toBe(0);
  expect(sentByModerator()).toContain("May I ask?");
  expect(sentByModerator()).not.toContain("I watch the harbour");

  await act(returned, { type: "newGame" });
  expect(readAlongOf(returned)).toEqual([]);
  expect(JSON.stringify(gameStorage.chats())).not.toContain("I watch the harbour");
});
