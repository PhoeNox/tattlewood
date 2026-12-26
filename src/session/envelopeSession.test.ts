// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { Envelope } from "../chat/chats";
import { everythingDelivered } from "../shared/fakeClock.fixtures";
import { theModerator } from "../table/person";
import { CHAT_LIMIT } from "./chatControls";
import { changedPage, linesOf, setPlayerChats, writeTo } from "./chatTable.fixtures";
import { act, admitEveryone, tableOf, type Person } from "./mediaTable.fixtures";
import type { ChatPlayerMessage } from "./messages";
import { beginFirstDay } from "./sessions.fixtures";
import { seatOf } from "./talkTable.fixtures";

type Notice = Extract<ChatPlayerMessage, { type: "chatNotice" }>;

/** The Envelopes that the person is shown from now on. */
function envelopesShownTo(person: Person) {
  const shown: Envelope[] = [];
  person.onEnvelope((envelope) => shown.push(envelope));
  return shown;
}

/** By the first day of a game in which everyone sees who writes to whom. */
async function tableWithEnvelopes(...names: string[]) {
  const table = await tableOf(...names);
  beginFirstDay(table.moderator);
  await setPlayerChats(table.moderator, { noticedBy: "everyone", open: "always" });
  return table;
}

test("while everyone sees who writes to whom, each message that arrives shows everyone at the table an Envelope from Seat to Seat, by day and by night", async () => {
  const { moderator, players: [anna, ben, clara] } =
    await tableWithEnvelopes("Anna", "Ben", "Clara");
  const [annasSeat, bensSeat] = [anna, ben].map(seatOf);
  const shown = [moderator, anna, ben, clara].map(envelopesShownTo);

  await writeTo(anna, bensSeat, "I watch the harbour");
  await act(moderator, { type: "nextPhase" });
  await writeTo(ben, annasSeat, "Then I am your friend");

  const envelopes = [{ from: annasSeat, to: bensSeat }, { from: bensSeat, to: annasSeat }];
  expect(shown).toEqual([envelopes, envelopes, envelopes, envelopes]);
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
