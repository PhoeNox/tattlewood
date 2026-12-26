// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { chatsAfter, noChats, type ChatMessage, type Chats } from "../chat/chats";
import type { DirectMessage } from "../chat/directMessage";
import type { PlayerChatSettings } from "../content/chatSettings";
import { emptyGame, emptySeat, type Game } from "../table/game";
import { theModerator } from "../table/person";
import { viewFor } from "../table/playerView";
import {
  deliveryAfter, nextDueOf, noDelivery, type DeliveryEvent, type FromModerator, type ToPlayer,
} from "./chatDelivery";
import type { ChatPlayerMessage } from "./messages";

/**
 * The page of Anna, to which one thing after another happens, after her browser has stored these
 * messages. The test speaks for all others.
 */
function pageOfAnna(...stored: ChatMessage[]) {
  let delivery = noDelivery;
  let chats: Chats = { ...noChats, gameNumber: 1, messages: stored };
  let now = 0;
  let clockAhead = 0;
  let lastId = 0;
  const newId = () => `message ${lastId += 1}`;
  const seats = ["anna", "ben", "clara"].map((seat) => emptySeat(seat, seat));
  let game: Game = { ...emptyGame, seats };
  const toPlayers: ToPlayer[] = [];
  const toModerator: ChatPlayerMessage[] = [];

  function happen(event: DeliveryEvent) {
    const moment = { now: now + clockAhead, steadyNow: now, newId };
    const outcome = deliveryAfter(delivery, chats, event, moment);
    delivery = outcome.delivery;
    chats = outcome.changes.reduce(chatsAfter, chats);
    toPlayers.push(...outcome.toPlayers);
    toModerator.push(...outcome.toModerator);
  }

  function hearOfTable() {
    const table = viewFor(game, "anna", 0);
    chats = chatsAfter(chats, { type: "table", table });
  }

  function hearOfGame() {
    hearOfTable();
    const view = viewFor(game, "anna", 0);
    happen({ type: "view", view });
  }

  function setPlayerChats(changed: Partial<PlayerChatSettings>) {
    const players = { ...game.chatSettings.players, ...changed };
    game = { ...game, chatSettings: { ...game.chatSettings, players } };
    hearOfGame();
  }

  function hear(from: string, message: DirectMessage) {
    happen({ type: "heard", from, message });
  }

  function hearFromModerator(message: FromModerator) {
    happen({ type: "fromModerator", message });
  }

  function connect(takesPart: boolean) {
    happen({ type: "connections", connections: { takesPart, others } });
  }

  function pass(milliseconds: number) {
    const until = now + milliseconds;
    for (;;) {
      const due = nextDueOf(delivery);
      if (due === undefined || due > until) break;
      now = due;
      happen({ type: "time" });
    }
    now = until;
  }

  let others = ["ben", "clara"].map((seat) =>
    ({ presence: { id: `page of ${seat}`, seat, handOvers: 0 }, isConnected: true }));
  connect(true);
  hearOfGame();
  return {
    toPlayers,
    toModerator,
    /** The texts of each batch of copies. */
    batches: () => toModerator.flatMap((message) =>
      message.type === "chatCopies" ? [message.messages.map(({ text }) => text)] : []),
    write: (to: string, text: string) => happen({ type: "write", to, text }),
    loseModerator: () => happen({ type: "linkLost" }),
    hearFromModerator,
    takeCopies: (...ids: string[]) => hearFromModerator({ type: "chatCopiesTaken", ids }),
    setClock: (ahead: number) => (clockAhead = ahead),
    confirm: (id: string) => hear("ben", { type: "taken", id }),
    setPlayerChats,
    /** Ben's Seat goes to someone else, of whom another tab, the connections and the view tell. */
    handOverBensSeat: () => {
      const seat = { ...emptySeat("ben", "Dora"), handOvers: 1 };
      game = { ...game, seats: game.seats.with(1, seat) };
    },
    hearFromOtherTab: hearOfTable,
    connectWithNewcomer: () => {
      const presence = { id: "page of Dora", seat: "ben", handOvers: 1 };
      others = others.with(0, { presence, isConnected: true });
      connect(true);
    },
    hearOfGame,
    writeAgain: (id: string) => happen({ type: "writeAgain", id }),
    connect,
    pass,
    hear,
    /** Each message as "text: how far it has come". */
    messages: () => chats.messages.map(({ text, delivery }) => `${text}: ${delivery ?? "arrived"}`),
  };
}

test("a message is under way until the other Player confirms it", () => {
  const { write, hear, confirm, messages, toPlayers } = pageOfAnna();

  write("ben", " Hello ");
  expect(messages()).toEqual(["Hello: underWay"]);
  expect(toPlayers).toEqual([{
    to: "ben",
    message: { type: "message", id: "message 1", gameNumber: 1, text: "Hello", readAlong: true },
  }]);
  hear("clara", { type: "taken", id: "message 1" });
  expect(messages()).toEqual(["Hello: underWay"]);

  confirm("message 1");
  expect(messages()).toEqual(["Hello: arrived"]);
});

test("without a confirmation within 10 seconds a message counts as not delivered, and each time it is sent again it has as long", () => {
  const { write, writeAgain, confirm, pass, messages, toPlayers } = pageOfAnna();
  write("ben", "Hello");
  pass(9_999);
  expect(messages()).toEqual(["Hello: underWay"]);
  pass(1);
  expect(messages()).toEqual(["Hello: failed"]);

  writeAgain("message 1");
  expect(toPlayers[1]).toEqual(toPlayers[0]);
  pass(9_999);
  expect(messages()).toEqual(["Hello: underWay"]);
  confirm("message 1");
  pass(1);
  writeAgain("message 1");
  expect(messages()).toEqual(["Hello: arrived"]);
  expect(toPlayers).toHaveLength(2);
});

test("once the page takes part, what was under way to another Player counts as not delivered, also what an earlier version has stored", () => {
  const stored: ChatMessage =
    { id: "stored", from: "anna", to: "ben", text: "Before", delivery: "underWay" };
  const { write, writeAgain, connect, messages } = pageOfAnna(stored);
  expect(messages()).toEqual(["Before: failed"]);

  write("table", "To all");
  writeAgain("stored");
  connect(true);
  expect(messages()).toEqual(["Before: underWay", "To all: underWay"]);
  connect(false);
  expect(messages()).toEqual(["Before: underWay", "To all: underWay"]);
  connect(true);
  expect(messages()).toEqual(["Before: failed", "To all: underWay"]);
});

const fromBen =
  { type: "message", id: "a", gameNumber: 1, text: "Hello", readAlong: false } as const;
const taken = { to: "ben", message: { type: "taken", id: "a" } };

test("what another Player writes is confirmed each time and shown once, whatever its id or a later text", () => {
  const { hear, write, messages, toPlayers } = pageOfAnna();

  hear("ben", fromBen);
  hear("ben", { ...fromBen, text: "Changed" });
  hear("clara", { ...fromBen, text: "Same id" });

  expect(messages()).toEqual(["Hello: arrived", "Same id: arrived"]);
  expect(toPlayers).toEqual([taken, taken, { ...taken, to: "clara" }]);

  write("ben", "Mine");
  hear("ben", { ...fromBen, id: "message 1", text: "Not yours" });
  expect(messages().slice(2)).toEqual(["Mine: underWay"]);
  expect(toPlayers).toHaveLength(4);
});

test("nobody keeps a message from being sent again by using its id in another Chat", () => {
  const { write, writeAgain, hear, confirm, pass, messages } = pageOfAnna();
  write("ben", "Mine");
  hear("clara", { ...fromBen, id: "message 1", text: "Same id" });
  pass(10_000);

  writeAgain("message 1");
  expect(messages()).toEqual(["Mine: underWay", "Same id: arrived"]);
  confirm("message 1");
  expect(messages()).toEqual(["Same id: arrived", "Mine: arrived"]);
});

test("what the settings do not allow, what is of another game and what nobody at a Seat has written is neither shown nor confirmed", () => {
  const { hear, setPlayerChats, messages, toPlayers } = pageOfAnna();

  hear("ben", { ...fromBen, gameNumber: 2 });
  hear(theModerator, fromBen);
  hear("nobody", fromBen);
  setPlayerChats({ between: "nobody" });
  hear("ben", fromBen);

  expect(messages()).toEqual([]);
  expect(toPlayers).toEqual([]);
});

test.each([
  { first: ["hearFromOtherTab"], then: ["hearOfGame", "connectWithNewcomer"] },
  { first: ["connectWithNewcomer", "hearFromOtherTab"], then: ["hearOfGame"] },
  { first: ["connectWithNewcomer"], then: ["hearOfGame"] },
  { first: ["hearOfGame"], then: ["connectWithNewcomer"] },
] as const)("with a hand-over only half known by $first, nothing goes to the Seat and nothing is taken from it", ({ first, then }) => {
  const page = pageOfAnna();
  page.handOverBensSeat();
  first.forEach((hearOfIt) => page[hearOfIt]());

  page.write("ben", "Only for one of them");
  page.hear("ben", fromBen);
  expect(page.toPlayers).toEqual([]);
  expect(page.messages()).toEqual([]);

  then.forEach((hearOfIt) => page[hearOfIt]());
  page.write("ben", "Welcome");
  page.hear("ben", fromBen);
  expect(page.messages()).toEqual(["Welcome: underWay", "Hello: arrived"]);
});

test("the Moderator gets a copy once the message has arrived, if they read along when it was written", () => {
  const { write, confirm, setPlayerChats, toPlayers, toModerator, batches } = pageOfAnna();
  setPlayerChats({ readBy: "theTwo" });
  write("ben", "Only for you");
  setPlayerChats({ readBy: "moderatorToo" });
  write("ben", "For the Moderator too");
  setPlayerChats({ readBy: "theTwo" });
  expect(toPlayers).toMatchObject([
    { message: { readAlong: false } }, { message: { readAlong: true } },
  ]);
  expect(toModerator).toEqual([]);

  confirm("message 1");
  confirm("message 2");

  expect(batches()).toEqual([["For the Moderator too"]]);
});

test("the copies go one batch after another, the next once the last one was taken or 10 seconds have passed", () => {
  const { write, confirm, pass, takeCopies, batches } = pageOfAnna();
  ["a", "b", "c"].forEach((text) => write("ben", text));
  ["message 1", "message 2", "message 3"].forEach(confirm);
  expect(batches()).toEqual([["a"]]);

  takeCopies("message 1");
  expect(batches()).toEqual([["a"], ["b", "c"]]);
  pass(9_999);
  expect(batches()).toHaveLength(2);
  pass(1);
  expect(batches()).toEqual([["a"], ["b", "c"], ["b", "c"]]);

  takeCopies("message 2", "message 3");
  pass(10_000);
  expect(batches()).toHaveLength(3);
});

test("while the Moderator is offline or another page of the Seat takes part, the copies wait, and then tell how long ago the confirmation came", () => {
  const { write, confirm, pass, setClock, connect, loseModerator, hearOfGame, toModerator } =
    pageOfAnna();
  write("ben", "a");
  confirm("message 1");
  loseModerator();
  write("ben", "b");
  pass(1_000);
  confirm("message 2");
  pass(500);
  connect(false);
  hearOfGame();
  expect(toModerator).toHaveLength(1);

  connect(true);
  const copyOf = (id: string, text: string, age: number) =>
    ({ id, to: "ben", handOvers: 0, text, age });
  const messages = [copyOf("message 1", "a", 1_500), copyOf("message 2", "b", 500)];
  expect(toModerator.slice(1)).toEqual([{ type: "chatCopies", gameNumber: 1, messages }]);

  setClock(-1_400);
  pass(0);
  loseModerator();
  hearOfGame();
  expect(toModerator[2]).toMatchObject({ messages: [{ age: 100 }, { age: 0 }] });
});

test.each([
  { written: "everyone", arrived: "everyone", isModeratorHere: true, count: 1 },
  { written: "nobody", arrived: "everyone", isModeratorHere: true, count: 0 },
  { written: "everyone", arrived: "nobody", isModeratorHere: true, count: 0 },
  { written: "everyone", arrived: "everyone", isModeratorHere: false, count: 0 },
] as const)("a message noticed by $written as it is written and by $arrived as it arrives, with the Moderator here: $isModeratorHere, causes $count notices", ({ written, arrived, isModeratorHere, count }) => {
  const { write, confirm, setPlayerChats, loseModerator, hearOfGame, toModerator } = pageOfAnna();
  setPlayerChats({ readBy: "theTwo", noticedBy: written });
  write("ben", "Hello");
  setPlayerChats({ noticedBy: arrived });
  if (!isModeratorHere) loseModerator();
  expect(toModerator).toEqual([]);

  confirm("message 1");
  confirm("message 1");
  hearOfGame();

  const notice = { type: "chatNotice", gameNumber: 1, to: "ben", handOvers: 0 };
  expect(toModerator).toEqual(Array.from({ length: count }, () => notice));
});

test("what goes through the Moderator's browser causes neither a copy nor a notice", () => {
  const { write, hearFromModerator, setPlayerChats, messages, toModerator } = pageOfAnna();
  setPlayerChats({ noticedBy: "everyone" });
  write("table", "To all");
  const sent = { type: "chat", id: "message 1", to: "table", text: "To all" };
  expect(toModerator).toEqual([sent]);

  const message = { id: "message 1", from: "anna", to: "table", text: "To all" };
  hearFromModerator({ type: "chat", message });

  expect(messages()).toEqual(["To all: arrived"]);
  expect(toModerator).toEqual([sent]);
});
