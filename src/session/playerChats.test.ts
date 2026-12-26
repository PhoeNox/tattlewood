// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import type { ChatMessage } from "../chat/chats";
import { writeDirectMessage } from "../chat/directMessage";
import { fakeMesh } from "../media/fakeMesh.fixtures";
import type { OtherMedia } from "../media/mesh";
import { fakeClock } from "../shared/fakeClock.fixtures";
import { emptyGame, emptySeat } from "../table/game";
import { viewFor } from "../table/playerView";
import { CHAT_LIMIT } from "./chatControls";
import { DELIVERY_LIMIT_MS } from "./chatDelivery";
import type { PlayerMessage } from "./messages";
import { openPlayerChats } from "./playerChats";
import { tabsOfOneBrowser } from "./sessions.fixtures";

const seats = ["anna", "ben", "clara"].map((seat) => emptySeat(seat, seat));
const viewIn = (gameNumber: number) => viewFor({ ...emptyGame, gameNumber, seats }, "anna", 0);
const others = ["ben", "clara"].map((seat): OtherMedia =>
  ({ presence: { id: `page of ${seat}`, seat }, connection: "connected" }));
const proof = "proof of Anna";

/** Anna's browser, whose tabs share what is stored. */
function browserOfAnna() {
  const clock = fakeClock();
  const openStorage = tabsOfOneBrowser();

  /** The new tab takes part; whether an earlier one still does is up to the test. */
  function openTab(gameNumber = 1) {
    let passOn: (from: string, text: string) => void = () => {};
    const onText = (listener: typeof passOn) => {
      passOn = listener;
    };
    const mesh = { ...fakeMesh({}, others), sendText: () => true, onText };
    const said: PlayerMessage[] = [];
    const storage = openStorage();
    const chats = openPlayerChats(storage, clock, mesh, (message) => said.push(message));
    const goOnIn = (game: number) => {
      const view = viewIn(game);
      chats.linkOpened(proof);
      chats.followTable(view);
    };
    goOnIn(gameNumber);
    const hear = (from: string, text: string, game = 1) => {
      const id = crypto.randomUUID();
      const message = { type: "message", id, gameNumber: game, text, readAlong: false } as const;
      const written = writeDirectMessage(message);
      passOn(from, written);
    };
    const chatWith = (person: string) =>
      get(chats.chats).own.find(({ partner }) => partner === person)!;
    const textsWith = (person: string) => chatWith(person).messages.map(({ text }) => text);
    const deliveries = () => chatWith("ben").messages.map(({ delivery }) => delivery);
    return { chats, mesh, said, goOnIn, hear, chatWith, textsWith, deliveries };
  }

  return { clock, openTab };
}

test("a message sent again from another tab counts as not delivered only after its own limit", () => {
  const { clock, openTab } = browserOfAnna();
  const first = openTab();
  first.chats.write("ben", "Are you there?");
  clock.advance(DELIVERY_LIMIT_MS / 2);
  first.mesh.changeOwn({ takesPart: false });
  const second = openTab();
  expect(second.deliveries()).toEqual(["failed"]);
  const [{ id }] = second.chatWith("ben").messages;
  second.chats.writeAgain(id);

  clock.advance(DELIVERY_LIMIT_MS - 1);
  expect(first.deliveries()).toEqual(["underWay"]);
  expect(second.deliveries()).toEqual(["underWay"]);

  clock.advance(1);
  expect(first.deliveries()).toEqual(["failed"]);
  expect(second.deliveries()).toEqual(["failed"]);
  expect([...first.said, ...second.said]).toEqual([]);
});

test("the page takes 10 messages in 10 seconds from each Seat", () => {
  const { clock, openTab } = browserOfAnna();
  const { hear, textsWith } = openTab();
  const texts = Array.from({ length: CHAT_LIMIT.uses }, (_, index) => `message ${index}`);

  [...texts, "too many"].forEach((text) => hear("ben", text));
  hear("clara", "Slowly");
  expect(textsWith("ben")).toEqual(texts);
  expect(textsWith("clara")).toEqual(["Slowly"]);

  clock.advance(CHAT_LIMIT.milliseconds);
  hear("ben", "Sorry");
  expect(textsWith("ben").at(-1)).toBe("Sorry");
});

test("a tab that has lost the Moderator does not undo that another one has read more", () => {
  const { openTab } = browserOfAnna();
  const [first, second] = [openTab(), openTab()];
  const [heard, missed] = ["heard", "missed"].map((id): ChatMessage =>
    ({ id, from: "ben", to: "table", text: id }));
  first.chats.take({ type: "chats", messages: [heard] });
  first.chats.linkLost();
  second.chats.take({ type: "chats", messages: [heard, missed] });
  second.chats.markRead("table");

  first.chats.markRead("table");

  const reloaded = openTab();
  reloaded.chats.take({ type: "chats", messages: [heard, missed] });
  expect(reloaded.chatWith("table").unread).toBe(0);
});

test("when the Moderator returns with an earlier game, the page goes on in it, also after a reload", () => {
  const { openTab } = browserOfAnna();
  const { chats, goOnIn, hear, textsWith } = openTab(2);
  hear("ben", "Of the lost game", 2);
  expect(textsWith("ben")).toEqual(["Of the lost game"]);

  chats.linkLost();
  goOnIn(1);
  expect(textsWith("ben")).toEqual([]);
  hear("ben", "Of the game that is back");

  expect(openTab().textsWith("ben")).toEqual(["Of the game that is back"]);
});
