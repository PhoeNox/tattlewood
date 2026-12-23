// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render } from "@testing-library/svelte";
import { expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import {
  beginFirstDay, clockOffBy, everythingDelivered, fakeClock, moderatorOf, playerOf, seatEveryone,
} from "../../session/sessions.fixtures";
import JoinedScreen from "./JoinedScreen.svelte";

/**
 * Allows motion. svelte/motion asks only once, while it loads, so this comes before the imports.
 */
vi.hoisted(() => {
  window.matchMedia = () =>
    Object.assign(new EventTarget(), { matches: false }) as MediaQueryList;
});

test.each([7_000, 0])(
  "with a clock %i ms ahead of the Moderator's, a Player's Pointer sets out after the countdown",
  async (ahead) => {
    const animation = { startTime: null, cancel: () => {} } as unknown as Animation;
    Element.prototype.animate = () => animation;
    onTestFinished(() => void Reflect.deleteProperty(Element.prototype, "animate"));
    const room = inMemoryRoom();
    const clock = fakeClock();
    const annasClock = clockOffBy(clock, () => ahead);
    const moderator = moderatorOf(room.host(), undefined, clock);
    const anna = playerOf(room.join(), "Anna", undefined, annasClock);
    render(JoinedScreen, { session: anna });
    await everythingDelivered();
    const [seat] = seatEveryone(moderator);
    beginFirstDay(moderator);
    moderator.act({ type: "nominate", nominator: seat, nominee: seat });
    clock.advance(5_000);
    const votingStarts = annasClock.steadyNow();

    moderator.act({ type: "startVote", pace: 1000 });
    await everythingDelivered();

    const setsOutAt = votingStarts + 3_000;
    expect(animation.startTime).toBe(setsOutAt - performance.timeOrigin);
  },
);
