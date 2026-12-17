// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../connection/inMemoryRoom";
import { islandPair } from "../content/testing/islandContent";
import { historyOf } from "../table/history";
import { emptyGameStorage, moderatorOf } from "./sessions.fixtures";

function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test("the History survives a reload and reaches no Player", async () => {
  const room = inMemoryRoom();
  const storage = emptyGameStorage();
  const moderator = moderatorOf(room.host(), storage);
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
  moderator.act({ type: "showRoles" });
  moderator.act({ type: "sendSnapshot", seat: anna, madeAt: 0 });
  moderator.act({ type: "nextPhase" });
  moderator.act({ type: "nominate", nominator: anna, nominee: ben });
  moderator.act({ type: "startVote", pace: 1000 });
  moderator.act({ type: "changeVote", nomination: 0, seat: anna, raised: true });
  moderator.act({ type: "closeVote" });
  moderator.act({ type: "changeLife", seat: ben, life: "dead" });
  await everythingDelivered();
  const history = historyOf(get(moderator.game));
  moderator.close();

  const reopened = moderatorOf(inMemoryRoom().host(), storage);

  expect(history.flatMap((phase) => phase.events.map((event) => event.type))).toEqual([
    "died",
    "nominated",
    "snapshotSent",
  ]);
  expect(historyOf(get(reopened.game))).toEqual(history);
  const everything = received.join();
  ["history", "closedVotes", "phaseChanged", "died", "nominated"].forEach((secret) => {
    expect(everything).not.toContain(secret);
  });
});
