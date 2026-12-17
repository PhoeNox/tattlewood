// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { islandPair } from "../content/testing/islandContent";
import { markersOf } from "../table/markers";
import { moderatorOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("no Marker reaches a Player, neither on their own Seat nor on another", async () => {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host());
  const links = await Promise.all([room.join().connect(), room.join().connect()]);
  const received: string[] = [];
  links.forEach((link, index) => {
    link.onMessage((text) => received.push(text));
    link.send(JSON.stringify({ type: "hello", playerName: ["Anna", "Ben"][index] }));
  });
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const [anna, ben] = get(moderator.game).seats.map((seat) => seat.id);

  moderator.act({ type: "chooseGame", ...islandPair() });
  moderator.act({ type: "dealRoles", roles: ["net-mender", "lantern-thief"] });
  moderator.act({ type: "placeMarker", seat: anna, marker: { de: "Geborgen", en: "Sheltered" } });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "placeMarker", seat: ben, marker: "Whispered at dawn" });
  moderator.act({ type: "placeMarker", seat: anna, marker: "Owes Ben a favour" });
  const owes = markersOf(get(moderator.game).seats[0])[1];
  moderator.act({ type: "removeMarker", seat: anna, marker: owes.id });
  await everythingDelivered();

  const texts = get(moderator.game).seats.map((seat) => markersOf(seat).map(({ text }) => text));
  expect(texts).toEqual([
    [{ de: "Geborgen", en: "Sheltered" }],
    ["Whispered at dawn"],
  ]);
  const views = received.filter((text) => text.includes('"type":"view"'));
  expect(views.length).toBeGreaterThanOrEqual(12);
  const everything = received.join();
  ["Geborgen", "Sheltered", "Whispered", "Owes Ben", "marker"].forEach((secret) => {
    expect(everything).not.toContain(secret);
  });
});
