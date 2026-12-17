// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { islandPair } from "../content/testing/islandContent";
import {
  emptyGameStorage, emptyPlayerStorage, moderatorOf, playerOf,
} from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Anna listens on a bare link, so that every message to her is seen; Ben and Clara are sessions. */
async function dealtTable() {
  const room = inMemoryRoom();
  const moderator = moderatorOf(room.host(), emptyGameStorage());
  const link = await room.join().connect();
  const toAnna: string[] = [];
  link.onMessage((text) => toAnna.push(text));
  link.send(JSON.stringify({ type: "hello", playerName: "Anna" }));
  const benStorage = emptyPlayerStorage();
  const ben = playerOf(room.join(), "Ben", benStorage);
  const clara = playerOf(room.join(), "Clara");
  await everythingDelivered();
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  const seatIds = get(moderator.game).seats.map((seat) => seat.id);
  moderator.act({ type: "chooseGame", ...islandPair() });
  // its random numbers are all 0, which gives Anna, Ben and Clara the second, third and first Role
  moderator.act({ type: "dealRoles", roles: ["muddled-cooper", "net-mender", "lantern-thief"] });
  moderator.act({ type: "changeIdentity", seat: seatIds[2], field: "believedRole", value: "tide-reader" });
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "placeMarker", seat: seatIds[0], marker: "Owes Ben a favour" });
  moderator.act({ type: "changeLife", seat: seatIds[0], life: "pendingDeath" });
  await everythingDelivered();
  return { room, moderator, toAnna, ben, benStorage, clara, seatIds };
}

test("a Snapshot reaches only the chosen Player and stays as it was made", async () => {
  const { moderator, toAnna, ben, clara, seatIds } = await dealtTable();
  const [anna, benSeat] = seatIds;
  const toAnnaBefore = toAnna.length;

  moderator.act({ type: "sendSnapshot", seat: benSeat, madeAt: 1_000 });
  moderator.act({ type: "changeLife", seat: anna, life: "dead" });
  await everythingDelivered();

  const snapshot = get(ben.view)?.snapshot;
  expect(snapshot).toEqual({
    madeAt: 1_000,
    phase: { kind: "night", number: 1 },
    seats: [
      {
        playerName: "Anna",
        trueRole: { de: "Netzflickerin", en: "Net Mender" },
        team: { de: "Inselvolk", en: "Islanders" },
        life: "pendingDeath",
        markers: ["Owes Ben a favour"],
      },
      {
        playerName: "Ben",
        trueRole: { de: "Laternendieb", en: "Lantern Thief" },
        team: { de: "Strandräuber", en: "Wreckers" },
        life: "alive",
        markers: [],
      },
      {
        playerName: "Clara",
        trueRole: { de: "Verwirrter Küfer", en: "Muddled Cooper" },
        believedRole: { de: "Gezeitenleserin", en: "Tide Reader" },
        team: { de: "Inselvolk", en: "Islanders" },
        life: "alive",
        markers: [],
      },
    ],
  });
  expect(get(clara.view)?.snapshot).toBeUndefined();
  const sentToAnna = toAnna.slice(toAnnaBefore).join();
  ["snapshot", "Owes Ben", "pendingDeath"].forEach((secret) => {
    expect(sentToAnna).not.toContain(secret);
  });

  moderator.act({ type: "sendSnapshot", seat: benSeat, madeAt: 2_000 });
  await everythingDelivered();
  expect(get(ben.view)?.snapshot).toMatchObject({ madeAt: 2_000, seats: [{ life: "dead" }, {}, {}] });
});

test("a Player keeps their Snapshot after a reload, but not into a new game", async () => {
  const { room, moderator, ben, benStorage, seatIds } = await dealtTable();
  moderator.act({ type: "sendSnapshot", seat: seatIds[1], madeAt: 1_000 });
  ben.close();
  await everythingDelivered();

  const reloaded = playerOf(room.join(), "Ben", benStorage);
  await everythingDelivered();
  expect(get(reloaded.view)?.snapshot?.madeAt).toBe(1_000);

  moderator.act({ type: "newGame" });
  await everythingDelivered();
  expect(get(reloaded.view)?.snapshot).toBeUndefined();
});

test("a Seat given to another person no longer holds a Snapshot", async () => {
  const { room, moderator, ben, seatIds } = await dealtTable();
  moderator.act({ type: "sendSnapshot", seat: seatIds[1], madeAt: 1_000 });
  ben.close();
  const dora = playerOf(room.join(), "Dora");
  await everythingDelivered();

  moderator.admit(get(moderator.arrivals)[0].id, seatIds[1]);
  await everythingDelivered();

  expect(get(dora.view)?.ownSeat).toBe(seatIds[1]);
  expect(get(dora.view)?.snapshot).toBeUndefined();
  expect(get(moderator.game).seats[1].snapshot).toBeUndefined();
});
