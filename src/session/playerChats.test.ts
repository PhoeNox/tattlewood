// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { fakeMesh } from "../media/fakeMesh.fixtures";
import type { OtherMedia } from "../media/mesh";
import { fakeClock } from "../shared/fakeClock.fixtures";
import { emptyGame, emptySeat } from "../table/game";
import { viewFor } from "../table/playerView";
import type { PlayerMessage } from "./messages";
import { DELIVERY_LIMIT_MS } from "./chatDelivery";
import { openPlayerChats } from "./playerChats";
import { tabsOfOneBrowser } from "./sessions.fixtures";

const seats = [emptySeat("anna", "Anna"), emptySeat("ben", "Ben")];
const game = { ...emptyGame, seats };
const annasView = viewFor(game, "anna", 0);
const ben: OtherMedia = { presence: { id: "page of Ben", seat: "ben" }, connection: "connected" };
const others = [ben];

/** Anna's browser, whose tabs share what is stored. */
function browserOfAnna() {
  const clock = fakeClock();
  const openStorage = tabsOfOneBrowser();

  /** The new tab takes part; whether an earlier one still does is up to the test. */
  function openTab() {
    const mesh = { ...fakeMesh({}, others), sendText: () => true, onText: () => {} };
    const said: PlayerMessage[] = [];
    const storage = openStorage();
    const chats = openPlayerChats(storage, clock, mesh, (message) => said.push(message));
    chats.linkOpened("proof of Anna");
    chats.followTable(annasView);
    const toBen = () => get(chats.chats).own.find(({ partner }) => partner === "ben")!.messages;
    const deliveries = () => toBen().map(({ delivery }) => delivery);
    return { chats, mesh, said, toBen, deliveries };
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
  const [{ id }] = second.toBen();
  second.chats.writeAgain(id);

  clock.advance(DELIVERY_LIMIT_MS - 1);
  expect(first.deliveries()).toEqual(["underWay"]);
  expect(second.deliveries()).toEqual(["underWay"]);

  clock.advance(1);
  expect(first.deliveries()).toEqual(["failed"]);
  expect(second.deliveries()).toEqual(["failed"]);
  expect([...first.said, ...second.said]).toEqual([]);
});
