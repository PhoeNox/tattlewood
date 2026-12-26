// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { Envelope } from "../chat/chats";
import { readDirectMessage } from "../chat/directMessage";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import { inMemoryMedia } from "../media/inMemoryMedia.fixtures";
import { everythingDelivered, fakeClock, passing } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { CHAT_LIMIT } from "./chatControls";
import {
  changedPage, deliveryOf, linesOf, setPlayerChats, writeAgain, writeTo,
} from "./chatTable.fixtures";
import { act, admitEveryone, withEachLink, type Person } from "./mediaTable.fixtures";
import type { ChatPlayerMessage } from "./messages";
import { DELIVERY_LIMIT_MS } from "./chatDelivery";
import {
  beginFirstDay, emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf, recordingSent,
} from "./sessions.fixtures";
import { seatOf } from "./talkTable.fixtures";

type Notice = Extract<ChatPlayerMessage, { type: "chatNotice" }>;

/** The Envelopes that the person is shown from now on. */
function envelopesShownTo(person: Person) {
  const shown: Envelope[] = [];
  person.onEnvelope((envelope) => shown.push(envelope));
  return shown;
}

/**
 * By the first day of a game in which everyone sees who writes to whom. The test knows all that the
 * Players' pages send the Moderator's browser, and can lose or double the confirmations that they
 * send each other.
 */
async function tableWithEnvelopes(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const moderator = host();
  let confirmations: "pass" | "lose" | "twice" = "pass";
  const direct: string[] = [];
  const network = withEachLink(media, (link) => ({
    ...link,
    onText: (listener) => link.onText((text) => {
      direct.push(text);
      const isConfirmation = readDirectMessage(text)?.type === "taken";
      if (!isConfirmation || confirmations !== "lose") listener(text);
      if (isConfirmation && confirmations === "twice") listener(text);
    }),
  }));
  const sent: string[] = [];
  const players = names.map((name) => {
    const line = recordingSent(room.join(), sent);
    return playerOf(line, name, emptyPlayerStorage(), clock, network);
  });
  await everythingDelivered();
  await admitEveryone(moderator);
  beginFirstDay(moderator);
  await everythingDelivered();
  await setPlayerChats(moderator, { noticedBy: "everyone", open: "always" });
  const noticesSent = () => sent.filter((text) => text.includes('"chatNotice"')).length;
  const confirm = (next: typeof confirmations) => {
    confirmations = next;
  };
  const sentByPlayers = () => [...sent, ...direct].join();
  return {
    room, moderator, host, players, noticesSent, sentByPlayers, confirm, pass: passing(clock),
  };
}

test("while everyone sees who writes to whom, each message that arrives shows everyone at the table an Envelope from Seat to Seat, by day and by night", async () => {
  const { moderator, players: [anna, ben, clara], sentByPlayers } = await tableWithEnvelopes(
    "Anna", "Ben", "Clara",
  );
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const shown = [moderator, anna, ben, clara].map(envelopesShownTo);

  await writeTo(anna, bensSeat, "I watch the harbour");
  await act(moderator, { type: "nextPhase" });
  await writeTo(ben, annasSeat, "Then I am your friend");

  const envelopes = [{ from: annasSeat, to: bensSeat }, { from: bensSeat, to: annasSeat }];
  expect(shown).toEqual([envelopes, envelopes, envelopes, envelopes]);
  // the sender's page alone keeps whether a message may be noticed
  expect(sentByPlayers()).not.toContain("mayBeNoticed");
});

test("while not everyone sees who writes to whom, no page sends any notice of it, and the Moderator can change that at any time", async () => {
  const { moderator, players: [anna, ben], noticesSent } = await tableWithEnvelopes("Anna", "Ben");
  const bensSeat = seatOf(ben);
  await setPlayerChats(moderator, { noticedBy: "nobody" });
  const shown = [moderator, anna, ben].map(envelopesShownTo);

  await writeTo(anna, bensSeat, "Only for you");
  expect(noticesSent()).toBe(0);
  expect(shown).toEqual([[], [], []]);

  await setPlayerChats(moderator, { noticedBy: "everyone" });
  await writeTo(anna, bensSeat, "Let them see");
  await setPlayerChats(moderator, { noticedBy: "nobody" });
  await writeTo(anna, bensSeat, "Only for you again");

  expect(noticesSent()).toBe(1);
  expect(shown.map(({ length }) => length)).toEqual([1, 1, 1]);
});

test("while the Moderator is offline there is no Envelope, and none is made up for on their return", async () => {
  const { moderator, players: [anna, ben], host, noticesSent } = await tableWithEnvelopes(
    "Anna", "Ben",
  );
  const bensSeat = seatOf(ben);
  const shownToPlayers = [anna, ben].map(envelopesShownTo);
  moderator.close();
  await everythingDelivered();

  await writeTo(anna, bensSeat, "While they are away");
  const returned = host();
  const shownToModerator = envelopesShownTo(returned);
  await everythingDelivered();

  expect(linesOf(ben, seatOf(anna))).toEqual(["Anna: While they are away"]);
  expect(noticesSent()).toBe(0);
  expect([shownToModerator, ...shownToPlayers]).toEqual([[], [], []]);

  await writeTo(anna, bensSeat, "Now they are back");

  expect([shownToModerator, ...shownToPlayers].map(({ length }) => length)).toEqual([1, 1, 1]);
});

test("the Public Chat and the Moderator Chats never cause an Envelope", async () => {
  const { moderator, players: [anna, ben], noticesSent } = await tableWithEnvelopes("Anna", "Ben");
  const annasSeat = seatOf(anna);
  const shown = [moderator, anna, ben].map(envelopesShownTo);

  await writeTo(anna, "table", "Good morning");
  await writeTo(anna, theModerator, "May I ask?");
  await writeTo(moderator, annasSeat, "Go on");
  await writeTo(moderator, "table", "Listen, everyone");

  expect(linesOf(ben)).toEqual(["Anna: Good morning", ": Listen, everyone"]);
  expect(linesOf(moderator, annasSeat)).toEqual(["Anna: May I ask?", ": Go on"]);
  expect(noticesSent()).toBe(0);
  expect(shown).toEqual([[], [], []]);
});

test("a message shows its Envelope only once it has arrived, and only one, however often it is sent", async () => {
  const { moderator, players: [anna, ben], noticesSent, confirm, pass } = await tableWithEnvelopes(
    "Anna", "Ben",
  );
  const bensSeat = seatOf(ben);
  const shown = envelopesShownTo(moderator);
  confirm("lose");

  await writeTo(anna, bensSeat, "Are you there?");
  await pass(DELIVERY_LIMIT_MS);
  expect(deliveryOf(anna, bensSeat)).toEqual(["Are you there?: failed"]);
  expect(shown).toEqual([]);

  confirm("twice");
  await writeAgain(anna, bensSeat);

  expect(noticesSent()).toBe(1);
  expect(shown).toEqual([{ from: seatOf(anna), to: bensSeat }]);
});

/**
 * A table with Envelopes and, after all others, the changed page of Clara. It gives notice of a
 * message as the test says, without writing any.
 */
async function tableWithChangedClara(...names: string[]) {
  const table = await tableWithEnvelopes(...names);
  const { moderator } = table;
  const { say } = await changedPage(table, "Clara");
  await admitEveryone(moderator);
  const { gameNumber, seats } = get(moderator.game);
  const clarasSeat = seats.at(-1)!.id;
  const giveNotice = (to: string, changed: Partial<Notice> = {}) =>
    say({ type: "chatNotice", gameNumber, to, handOvers: 0, ...changed });
  return { ...table, clarasSeat, giveNotice, say };
}

test("the Moderator's browser checks each notice itself, and shows no Envelope while the setting is off, for another game, or for no other Player", async () => {
  const { moderator, players: [anna], clarasSeat, giveNotice } =
    await tableWithChangedClara("Anna");
  const annasSeat = seatOf(anna);
  const shown = [moderator, anna].map(envelopesShownTo);

  await setPlayerChats(moderator, { noticedBy: "nobody" });
  await giveNotice(annasSeat);
  await setPlayerChats(moderator, { noticedBy: "everyone" });
  await giveNotice(annasSeat, { gameNumber: get(moderator.game).gameNumber - 1 });
  for (const to of [clarasSeat, "nobody's Seat", "table", theModerator]) await giveNotice(to);

  expect(shown).toEqual([[], []]);

  await giveNotice(annasSeat);

  const envelope = { from: clarasSeat, to: annasSeat };
  expect(shown).toEqual([[envelope], [envelope]]);
});

test("a notice of a message to someone who has left their Seat shows no Envelope to the new person there", async () => {
  const table = await tableWithChangedClara("Anna");
  const { moderator, players: [anna], clarasSeat, giveNotice } = table;
  const annasSeat = seatOf(anna);
  const shown = envelopesShownTo(moderator);
  await changedPage(table, "Dora");
  moderator.admit(get(moderator.arrivals)[0].id, annasSeat);
  await everythingDelivered();

  await giveNotice(annasSeat, { handOvers: 0 });
  expect(shown).toEqual([]);

  await giveNotice(annasSeat, { handOvers: 1 });
  expect(shown).toEqual([{ from: clarasSeat, to: annasSeat }]);
});

test("a message that has arrived shows its Envelope, although the settings, the Phase or the order of the Seats would not allow it any more", async () => {
  const { moderator, players: [anna, ben], clarasSeat, giveNotice } =
    await tableWithChangedClara("Anna", "Ben", "Dora");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const shown = envelopesShownTo(moderator);

  // in the circle of Anna, Ben, Dora and Clara
  await setPlayerChats(moderator, { between: "neighbours" });
  await giveNotice(bensSeat);
  await setPlayerChats(moderator, { between: "nobody" });
  await giveNotice(annasSeat);
  await setPlayerChats(moderator, { between: "everyone", open: "byDay" });
  await act(moderator, { type: "nextPhase" });
  await giveNotice(annasSeat);

  expect(shown.map(({ from, to }) => [from, to])).toEqual(
    [[clarasSeat, bensSeat], [clarasSeat, annasSeat], [clarasSeat, annasSeat]],
  );
});

test("the notices are limited for each sender and receiver, and take nothing from what a Seat may write", async () => {
  const { moderator, players: [anna, ben], giveNotice, clarasSeat, say, pass } =
    await tableWithChangedClara("Anna", "Ben");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const shown = envelopesShownTo(moderator);
  const writeToTable = (text: string) =>
    say({ type: "chat", id: crypto.randomUUID(), to: "table", text });
  const toAnna = { from: clarasSeat, to: annasSeat };
  const toBen = { from: clarasSeat, to: bensSeat };

  for (let index = 0; index <= CHAT_LIMIT.uses; index += 1) await giveNotice(annasSeat);
  await giveNotice(bensSeat);
  for (let index = 0; index < CHAT_LIMIT.uses; index += 1) await writeToTable(`${index}`);

  const allowed = Array.from({ length: CHAT_LIMIT.uses }, () => toAnna);
  expect(shown).toEqual([...allowed, toBen]);
  expect(linesOf(anna)).toHaveLength(CHAT_LIMIT.uses);

  await pass(CHAT_LIMIT.milliseconds);
  await giveNotice(annasSeat);

  expect(shown).toEqual([...allowed, toBen, toAnna]);
});

test("a message written while not everyone sees who writes to whom shows no Envelope, even if it arrives once they do, or is sent again", async () => {
  const { moderator, players: [anna, ben], noticesSent, confirm, pass } = await tableWithEnvelopes(
    "Anna", "Ben",
  );
  const bensSeat = seatOf(ben);
  await setPlayerChats(moderator, { noticedBy: "nobody" });
  const shown = envelopesShownTo(moderator);
  confirm("lose");

  await writeTo(anna, bensSeat, "Only for you");
  await setPlayerChats(moderator, { noticedBy: "everyone" });
  confirm("pass");
  await pass(DELIVERY_LIMIT_MS);
  await writeAgain(anna, bensSeat);

  expect(deliveryOf(anna, bensSeat)).toEqual(["Only for you: arrived"]);
  expect(noticesSent()).toBe(0);
  expect(shown).toEqual([]);
});
