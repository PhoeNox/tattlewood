// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { defaultChatSettings, type ChatSettings } from "../content/chatSettings";
import { emptyGame, emptySeat, type Game } from "../table/game";
import { theModerator } from "../table/person";
import { chatTable } from "./chatRules";
import { noChats, type ChatMessage, type MessageId } from "./chats";
import { chatsViewOf, isListed, type Reach } from "./chatsView";

const everyone: Reach = {
  moderator: true, takesPart: true, present: ["s2", "s3"], connected: ["s2", "s3"],
};

const messages: readonly ChatMessage[] = ["s1", "s2", "s1", "s2", "s3"].map(
  (from, index) => ({ id: `message ${index + 1}`, from, to: "table", text: "Hello" }),
);

function unreadWith(lastRead: MessageId | undefined) {
  const chats = { ...noChats, messages, lastRead: { table: lastRead } };
  const table = chatTable(emptyGame);
  const [chat] = chatsViewOf(chats, table, "s1", everyone).own;
  return chat.unread;
}

test.each([
  ["nothing was read", undefined, 3],
  ["something was read", "message 2", 2],
  ["all was read", "message 5", 0],
  ["what was read is no longer kept", "message 0", 3],
])("when %s, the unread messages of others count", (_, lastRead, unread) => {
  expect(unreadWith(lastRead)).toBe(unread);
});

test("a message with the same id in another Chat does not count for what was read", () => {
  const twice: ChatMessage = { id: "message 5", from: "s3", to: "s1", text: "Hello" };
  const chats = { ...noChats, messages: [twice, ...messages], lastRead: { table: "message 5" } };
  const table = chatTable(emptyGame);

  expect(chatsViewOf(chats, table, "s1", everyone).own[0].unread).toBe(0);
});

/** The list of the Player at the first Seat, as "partner: lock". */
function listIn(chatSettings: ChatSettings, game: Partial<Game> = {}, written = messages) {
  const chats = { ...noChats, messages: written };
  const table = chatTable({ ...emptyGame, chatSettings, ...game });
  const { own } = chatsViewOf(chats, table, "s1", everyone);
  return own.filter(isListed).map(({ partner, lock }) => `${partner}: ${lock ?? "open"}`);
}

test("a Chat that is turned off is in the list only if it holds messages", () => {
  const off: ChatSettings = { ...defaultChatSettings, public: "none", moderator: "none" };

  expect(listIn(off)).toEqual(["table: off"]);
  expect(listIn(off, {}, [])).toEqual([]);
});

test("a Chat that is only closed for the night stays in the list, even if empty", () => {
  const night = { rolesShown: true, phase: { kind: "night", number: 1 } } as const;

  expect(listIn(defaultChatSettings, night, [])).toEqual(["table: night", "moderator: open"]);
});

const threeSeats = ["s1", "s2", "s3"].map((id) => emptySeat(id, "Anna"));

test("a Player has a Chat with each other one, of which those off or not allowed are listed only with messages", () => {
  const between = (players: Partial<ChatSettings["players"]>): ChatSettings =>
    ({ ...defaultChatSettings, players: { ...defaultChatSettings.players, ...players } });
  const seats = [...threeSeats, emptySeat("s4", "Dora")];
  const fromClara: ChatMessage = { id: "a", from: "s3", to: "s1", text: "Hello" };
  const open = ["table: open", "moderator: open"];
  const reasons = ["s2: open", "s3: open", "s4: playerOffline"];

  expect(listIn(between({ between: "everyone" }), { seats }, [])).toEqual([...open, ...reasons]);
  expect(listIn(between({ between: "neighbours" }), { seats }, []))
    .toEqual([...open, "s2: open", "s4: playerOffline"]);
  expect(listIn(between({ between: "neighbours" }), { seats }, [fromClara]))
    .toEqual([...open, "s2: open", "s3: notNeighbours", "s4: playerOffline"]);
  expect(listIn(between({ between: "nobody" }), { seats }, [])).toEqual(open);
});

test.each<[string, Partial<Reach>, string | undefined]>([
  ["the Moderator is offline", { moderator: false }, undefined],
  ["another page of the own Seat takes part", { takesPart: false, present: [] }, "otherPage"],
  ["the other Player is offline", { present: ["s3"], connected: ["s3"] }, "playerOffline"],
  ["there is no direct connection", { connected: ["s3"] }, "noDirectConnection"],
])("when %s, a Player Chat has the right lock", (_, reach, lock) => {
  const table = chatTable({ ...emptyGame, seats: threeSeats });

  const { own } = chatsViewOf(noChats, table, "s1", { ...everyone, ...reach });

  expect(own.find(({ partner }) => partner === "s2")!.lock).toBe(lock);
});

test("each Player Chat holds only its own messages, and the Moderator has none of them", () => {
  const table = chatTable({ ...emptyGame, seats: threeSeats });
  const written: readonly ChatMessage[] = [
    { id: "a", from: "s1", to: "s2", text: "Hello" },
    { id: "b", from: "s3", to: "s1", text: "Hello" },
    { id: "c", from: "s2", to: "s1", text: "Hello" },
  ];
  const chats = { ...noChats, messages: written };
  const idsFor = (self: string) => chatsViewOf(chats, table, self, everyone).own.map(
    ({ partner, messages, unread }) => [partner, messages.map(({ id }) => id).join(), unread],
  );

  expect(idsFor("s1")).toEqual([
    ["table", "", 0], ["moderator", "", 0], ["s2", "a,c", 1], ["s3", "b", 1],
  ]);
  expect(idsFor(theModerator)).toEqual([
    ["table", "", 0], ["s1", "", 0], ["s2", "", 0], ["s3", "", 0],
  ]);
});
