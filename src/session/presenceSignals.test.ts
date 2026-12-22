// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { PresenceId } from "../media/presence";
import type { SeatId } from "../table/game";
import type { ModeratorMessage } from "./messages";
import { openPresenceSignals, SIGNAL_LIMIT, type SeatedPage } from "./presenceSignals";
import { openSeatPresences } from "./seatPresences";
import { emptyGameStorage, fakeClock } from "./sessions.fixtures";

const seatOfAnna = { id: "anna", seat: "first" };
const seatOfBen = { id: "ben", seat: "second" };
const seatOfClara = { id: "clara", seat: "third" };

/** The pages of the Seats, connected and disconnected by the test. */
function openTable() {
  const clock = fakeClock();
  const storage = emptyGameStorage();
  const presences = openSeatPresences("moderator", storage, clock, () => undefined);
  let pages: readonly SeatedPage[] = [];
  const signals = openPresenceSignals("moderator", presences, clock, () => pages);
  const heardByModerator: { from: PresenceId; signal: string }[] = [];
  signals.meshTransport.onSignal((from, signal) => heardByModerator.push({ from, signal }));

  function setPages(next: readonly SeatedPage[]) {
    pages = next;
    const claims = pages.flatMap(({ seat, claim }) =>
      claim === undefined ? [] : [{ ...claim, seat }]);
    presences.follow(claims);
    signals.followPages();
  }

  function connect({ id, seat }: { id: PresenceId; seat: SeatId }) {
    const received: ModeratorMessage[] = [];
    const page: SeatedPage = {
      seat,
      claim: { id, openedAt: clock.now() },
      send: (message) => received.push(message),
    };
    setPages([...pages, page]);
    return {
      received,
      heard: () => received.filter((message) => message.type === "signal"),
      signal: (to: PresenceId, signal: string) => signals.passOn(page, to, signal),
      disconnect: () => setPages(pages.filter((other) => other !== page)),
    };
  }

  return { clock, connect, heardByModerator, sendAsModerator: signals.meshTransport.sendSignal };
}

test("a page that returns gets the Roster and then the latest signal of each sender", () => {
  const { connect, sendAsModerator } = openTable();
  const anna = connect(seatOfAnna);
  const ben = connect(seatOfBen);
  const clara = connect(seatOfClara);
  ben.disconnect();
  anna.signal("ben", "outdated");
  sendAsModerator("ben", "outdated");
  anna.signal("ben", "from Anna");
  sendAsModerator("ben", "from the Moderator");
  clara.signal("ben", "from Clara");

  const returned = connect(seatOfBen);

  const presences = [{ id: "moderator" }, seatOfAnna, seatOfBen, seatOfClara];
  expect(returned.received).toEqual([
    { type: "roster", roster: { presences } },
    { type: "signal", from: "anna", signal: "from Anna" },
    { type: "signal", from: "moderator", signal: "from the Moderator" },
    { type: "signal", from: "clara", signal: "from Clara" },
  ]);
  connect(seatOfAnna);
  expect(returned.heard()).toHaveLength(3);
});

test("a signal held back is dropped once its sender takes part no more", () => {
  const { clock, connect } = openTable();
  connect(seatOfClara);
  const anna = connect(seatOfAnna);
  const ben = connect(seatOfBen);
  ben.disconnect();
  anna.signal("ben", "from the page before");
  clock.advance(1);
  connect({ ...seatOfAnna, id: "anna reloaded" });

  const returned = connect(seatOfBen);

  expect(returned.heard()).toEqual([]);
});

test("a Seat may pass on only so many signals to a Presence, whichever page sends them", () => {
  const { clock, connect, heardByModerator } = openTable();
  const ben = connect(seatOfBen);
  const anna = connect(seatOfAnna);
  const flood = (page: typeof anna, to: PresenceId) => {
    for (let sent = 0; sent < 2 * SIGNAL_LIMIT.uses; sent += 1) page.signal(to, "offer");
  };

  flood(anna, "ben");
  clock.advance(1);
  const reloaded = connect({ ...seatOfAnna, id: "anna reloaded" });
  flood(reloaded, "ben");
  expect(ben.heard()).toHaveLength(SIGNAL_LIMIT.uses);

  flood(reloaded, "moderator");
  expect(heardByModerator).toHaveLength(SIGNAL_LIMIT.uses);

  clock.advance(SIGNAL_LIMIT.milliseconds);
  flood(reloaded, "ben");
  expect(ben.heard()).toHaveLength(2 * SIGNAL_LIMIT.uses);
});

test("no Player can pose as someone else", () => {
  const { connect, heardByModerator } = openTable();
  const anna = connect(seatOfAnna);
  const ben = connect(seatOfBen);
  const asAnna = connect({ ...seatOfClara, id: "anna" });
  const asModerator = connect({ id: "moderator", seat: "fourth" });

  for (const posing of [asAnna, asModerator]) {
    posing.signal("ben", "posing");
    posing.signal("moderator", "posing");
  }
  anna.signal("ben", "real");
  anna.signal("moderator", "real");
  ben.signal("anna", "answer");

  expect(ben.heard()).toEqual([{ type: "signal", from: "anna", signal: "real" }]);
  expect(heardByModerator).toEqual([{ from: "anna", signal: "real" }]);
  expect(anna.heard()).toEqual([{ type: "signal", from: "ben", signal: "answer" }]);
  expect(asAnna.heard()).toEqual([]);
});
