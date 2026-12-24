// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { chatTable, type ChatTable } from "../chat/chatRules";
import type { ChatMessage, ChatPartner } from "../chat/chats";
import { emptyGame } from "../table/game";
import { theModerator } from "../table/person";
import { openSeatChats, type SeatChats } from "./seatChats";
import { tabsOfOneBrowser } from "./sessions.fixtures";

const anna = "s1";
const ben = "s2";
const clara = "s3";
const annasProof = "proof of Anna";

function tableAt(
  gameNumber: number, seatingNumber: number, handOvers: Record<string, number>,
): ChatTable {
  const seats = Object.entries(handOvers).map(([id, count]) =>
    ({ id, handOvers: count, playerName: id, alive: true, canVote: true }));
  return { ...chatTable(emptyGame), gameNumber, seatingNumber, seats };
}

const firstTable = tableAt(1, 2, { [anna]: 0, [ben]: 0 });

/** Opens one tab after the other in a browser, by default with the Seat of Anna. */
function browser() {
  const openStorage = tabsOfOneBrowser();
  const openTab = (table = firstTable, proof = annasProof) => {
    const storage = openStorage();
    const tab = openSeatChats(storage, () => {});
    tab.takeSeat(proof);
    tab.expectFirstTable();
    tab.followTable(table);
    return tab;
  };
  const stored = () => openStorage().chatsOf(annasProof).read();
  return { openStorage, openTab, stored };
}

const toTable = (id: string): ChatMessage => ({ id, from: ben, to: "table", text: id });
const fromModerator = (id: string): ChatMessage =>
  ({ id, from: theModerator, to: anna, text: id });
const toAnna = (id: string, from = ben): ChatMessage => ({ id, from, to: anna, text: id });

function tell(tab: SeatChats, ...messages: ChatMessage[]) {
  tab.change({ type: "told", messages });
}

function add(tab: SeatChats, message: ChatMessage) {
  tab.change({ type: "message", message });
}

function read(tab: SeatChats, partner: ChatPartner, hasAll = true) {
  tab.change({ type: "read", self: anna, partner, hasAll });
}

const idsOf = (tab: SeatChats) => tab.now().messages.map(({ id }) => id);
const lastReadOf = (tab: SeatChats) => tab.now().lastRead;

test.each([
  { knows: "that it may lack messages", hasAll: false, mark: "missed" },
  { knows: "that it was told of all messages", hasAll: true, mark: "a" },
])("when a tab reads a Chat of which another one has read more, and knows $knows, the mark is at $mark", ({ hasAll, mark }) => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  tell(first, toTable("a"));
  tell(second, toTable("a"), toTable("missed"));
  read(second, "table");

  read(first, "table", hasAll);

  const reloaded = openTab();
  expect(lastReadOf(reloaded).table).toBe(mark);
});

test("of what the tabs have read in a Chat, the later message counts in each, as far as it was told of it", () => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  tell(first, toTable("no longer kept"));
  read(first, "table");
  tell(second, toTable("a"));
  read(second, "table");
  tell(first, toTable("a"), toTable("b"));
  expect(lastReadOf(first).table).toBe("a");

  read(first, "table");
  expect(lastReadOf(second).table).toBe("a");
  tell(second, toTable("a"), toTable("b"));
  expect(lastReadOf(second).table).toBe("b");
  const third = openTab();
  tell(third, toTable("a"));
  read(third, "table");
  expect(lastReadOf(first).table).toBe("b");
  add(first, toAnna("c"));

  const reloaded = openTab();
  tell(reloaded, toTable("a"), toTable("b"));
  expect(lastReadOf(reloaded).table).toBe("b");
});

test("a Player Chat has no say in how far another Chat was read, even with the same id", () => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  add(first, toAnna("b"));
  tell(first, toTable("a"));
  read(first, "table");
  tell(second, toTable("a"), toTable("b"));
  read(second, "table");

  expect(lastReadOf(first).table).toBe("a");
});

test("the browser stores only the Player Chats, beside what was read in all Chats", () => {
  const { openTab, stored } = browser();
  const tab = openTab();
  tell(tab, toTable("a"), fromModerator("b"));
  add(tab, toAnna("c"));
  ["table", theModerator, ben].forEach((partner) => read(tab, partner));

  expect(stored()).toEqual({
    gameNumber: 1,
    seatingNumber: 2,
    handOvers: { [anna]: 0, [ben]: 0 },
    messages: [toAnna("c")],
    lastRead: { table: "a", [theModerator]: "b", [ben]: "c" },
  });
});

test.each([
  ["added", { [anna]: 0, [ben]: 0, [clara]: 0, s4: 0 }],
  ["deleted", { [anna]: 0, [ben]: 0 }],
  ["handed over", { [anna]: 0, [ben]: 0, [clara]: 1 }],
])("what one tab has read stays read when a Seat is %s, also if another one hears late of it", (_, handOvers) => {
  const { openTab } = browser();
  const table = tableAt(1, 3, { [anna]: 0, [ben]: 0, [clara]: 0 });
  const [first, second] = [openTab(table), openTab(table)];
  const told = [toTable("a"), fromModerator("b")];
  [first, second].forEach((tab) => tell(tab, ...told));
  add(second, toAnna("c"));
  ["table", theModerator, ben].forEach((partner) => read(second, partner));
  add(second, toTable("missed"));
  read(second, "table");
  const changed = tableAt(1, 4, handOvers);

  second.followTable(changed);
  first.expectFirstTable();
  first.followTable(changed);
  tell(first, ...told, toTable("missed"));

  const lastRead = { table: "missed", [theModerator]: "b", [ben]: "c" };
  const reloaded = openTab(changed);
  for (const tab of [first, second, reloaded]) expect(lastReadOf(tab)).toEqual(lastRead);
});

test("a tab that hears late of a new game keeps what another one has stored in it, also after a hand-over", () => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  const newGame = tableAt(2, 2, { [anna]: 0, [ben]: 0 });
  const handedOver = tableAt(2, 3, { [anna]: 0, [ben]: 1 });
  add(first, toAnna("of the last game"));
  tell(first, toTable("of the last game"));
  read(first, "table");
  second.followTable(newGame);
  second.followTable(handedOver);
  add(second, toAnna("of the new game"));

  read(first, ben);
  expect(idsOf(first)).toEqual(["of the last game", "of the last game"]);
  first.followTable(newGame);

  const reloaded = openTab(handedOver);
  for (const tab of [first, second, reloaded]) {
    expect(idsOf(tab)).toEqual(["of the new game"]);
    expect(lastReadOf(tab)).toEqual({});
  }
});

test("a tab that works through older tables late deletes nothing that another one has stored since", () => {
  const { openTab } = browser();
  const tables = [
    tableAt(1, 3, { [anna]: 0, [ben]: 0, [clara]: 0 }),
    tableAt(1, 4, { [anna]: 0, [ben]: 1, [clara]: 0 }),
    tableAt(1, 5, { [anna]: 0, [ben]: 1, [clara]: 1 }),
  ];
  const [first, second] = [openTab(), openTab()];
  tables.forEach(second.followTable);
  add(second, toAnna("from the new one"));
  add(second, toAnna("from the last one", clara));

  tables.forEach(first.followTable);

  const reloaded = openTab(tables[2]);
  // only the first one on a link may be older
  reloaded.followTable(tables[0]);
  for (const tab of [first, second, reloaded]) {
    expect(idsOf(tab)).toEqual(["from the new one", "from the last one"]);
  }
});

test("a tab that hears late of a hand-over knows from the other one that the person is gone, and keeps what the new one writes", () => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  add(second, toAnna("from Ben"));
  read(second, ben);
  const handedOver = tableAt(1, 3, { [anna]: 0, [ben]: 1 });

  first.followTable(handedOver);
  expect(second.now()).toMatchObject({ messages: [], handOvers: { [ben]: 1 } });
  expect(lastReadOf(second)).not.toHaveProperty(ben);
  add(first, toAnna("from the new one"));
  second.followTable(handedOver);

  for (const tab of [first, second]) expect(idsOf(tab)).toEqual(["from the new one"]);
});

test.each([
  { lost: "game", tabs: "stay open", lostTable: tableAt(2, 3, { [anna]: 0, [ben]: 0 }) },
  { lost: "game", tabs: "are reloaded", lostTable: tableAt(2, 3, { [anna]: 0, [ben]: 0 }) },
  { lost: "seating", tabs: "stay open", lostTable: tableAt(1, 3, { [anna]: 0, [ben]: 1 }) },
  { lost: "seating", tabs: "are reloaded", lostTable: tableAt(1, 3, { [anna]: 0, [ben]: 1 }) },
])("when the Moderator returns with an earlier $lost, two tabs that $tabs go on by it together, and nothing of the lost one shows again", ({ tabs, lostTable }) => {
  const { openTab } = browser();
  const before = [openTab(), openTab()];
  before.forEach((tab) => tab.followTable(lostTable));
  add(before[0], toAnna("lost"));
  const goBack = (tab: SeatChats) => {
    tab.expectFirstTable();
    tab.followTable(firstTable);
    return tab;
  };
  const isReloaded = tabs === "are reloaded";
  if (isReloaded) before.forEach((tab) => tab.close());

  const first = isReloaded ? openTab() : goBack(before[0]);
  expect(idsOf(first)).toEqual([]);
  add(first, toAnna("of the one that is back"));
  if (!isReloaded) expect(idsOf(before[1])).toEqual(["lost"]);
  const second = isReloaded ? openTab() : goBack(before[1]);
  add(second, toAnna("of both tabs"));

  for (const tab of [first, second, openTab()]) {
    expect(idsOf(tab)).toEqual(["of the one that is back", "of both tabs"]);
  }
  second.followTable(lostTable);
  expect(idsOf(second)).toEqual([]);
});

test("tabs with different Seats keep their Chats apart, and forget only their own", () => {
  const { openTab } = browser();
  const [annas, zoes] = [annasProof, "proof of Zoe"].map((proof) => openTab(firstTable, proof));
  add(annas, toAnna("to Anna"));
  add(zoes, toAnna("to Zoe"));
  expect(idsOf(annas)).toEqual(["to Anna"]);

  annas.forget();

  expect(idsOf(annas)).toEqual([]);
  const [annasNext, zoesNext] =
    [annasProof, "proof of Zoe"].map((proof) => openTab(firstTable, proof));
  expect(idsOf(annasNext)).toEqual([]);
  expect(idsOf(zoesNext)).toEqual(["to Zoe"]);
});

test("a page that gets another Seat goes on with what is stored for that one", () => {
  const { openTab } = browser();
  const tab = openTab();
  add(tab, toAnna("to Anna"));
  tell(tab, toTable("a"));
  const zoes = openTab(firstTable, "proof of Zoe");
  add(zoes, toAnna("to Zoe"));

  tab.takeSeat("proof of Zoe");
  tab.followTable(firstTable);

  expect(idsOf(tab)).toEqual(["to Zoe"]);
});

test("the Chats are put together anew only once this tab or another one has changed something", () => {
  const { openTab } = browser();
  const [first, second] = [openTab(), openTab()];
  add(first, toAnna("a"));
  tell(first, toTable("b"));
  const before = first.now();
  expect(first.now()).toBe(before);

  add(second, toAnna("c"));

  const after = first.now();
  expect(after.messages).toHaveLength(3);
  expect(first.now()).toBe(after);
});

test("a tab is told of its own changes and those of another one, until it is closed", () => {
  const { openStorage, openTab } = browser();
  const storage = openStorage();
  const seen: string[][] = [];
  const tab = openSeatChats(storage, () => seen.push(idsOf(tab)));
  tab.takeSeat(annasProof);
  tab.followTable(firstTable);
  const other = openTab();
  seen.length = 0;

  add(tab, toAnna("a"));
  tab.change({ type: "failed", ids: ["a"] });
  add(other, toAnna("b"));
  tab.close();
  add(other, toAnna("c"));
  add(tab, toAnna("too late"));

  expect(seen).toEqual([["a"], ["a", "b"]]);
  expect(idsOf(other)).toEqual(["a", "b", "c"]);
});
