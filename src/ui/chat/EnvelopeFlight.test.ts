// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { expect, test, vi } from "vitest";
import type { Envelope } from "../../chat/chats";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { stubAnimate } from "../animate.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { renderedPlaces } from "../table/circleLayout.fixtures";
import { noClicks, plainSeat } from "../table/shownSeat.fixtures";
import TableCircle from "../table/TableCircle.svelte";
import { contextOfChats } from "./pageChats.fixtures";

/**
 * Allows motion. svelte/motion asks only once, while it loads, so this comes before the imports.
 */
vi.hoisted(() => {
  window.matchMedia = () =>
    Object.assign(new EventTarget(), { matches: false }) as MediaQueryList;
});

const nothing = createRawSnippet(() => ({ render: () => "<p></p>" }));

test("one Envelope flies from the Seat of the sender to that of the receiver", async () => {
  currentLanguage.choose("en");
  const { animate } = stubAnimate();
  let show: (envelope: Envelope) => void = () => {};
  const context = contextOfChats({
    onEnvelope: (listener) => {
      show = listener;
      return () => {};
    },
  });
  const seats = ["Anna", "Ben", "Clara"].map((playerName, index) => ({
    id: `s${index + 1}`,
    playerName,
  }));
  const props = {
    seats, shownSeat: plainSeat, clicks: noClicks, centre: nothing, mesh: fakeMesh(),
    away: new Set<string>(), raisedHands: [],
  };
  render(TableCircle, { props, context });

  show({ from: "s3", to: "s2" });
  await tick();

  const envelopes = screen.getByRole("img", { name: "Clara writes to Ben" })
    .querySelectorAll("svg");
  expect(envelopes).toHaveLength(1);
  const [from, to] = [2, 1].map((index) => {
    const { left, top } = renderedPlaces(seats.length)[index].envelope;
    return { left: `${left}px`, top: `${top}px` };
  });
  expect(Number.parseFloat(envelopes[0].style.left)).toBeCloseTo(Number.parseFloat(from.left), 2);
  expect(Number.parseFloat(envelopes[0].style.top)).toBeCloseTo(Number.parseFloat(from.top), 2);
  expect(animate).toHaveBeenCalledExactlyOnceWith([from, to], expect.anything());
});
