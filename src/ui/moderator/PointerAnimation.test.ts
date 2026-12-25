// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fireEvent, screen } from "@testing-library/svelte";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { stubAnimate } from "../animate.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { openDrawer } from "../table/drawers.fixtures";
import { nominated, renderModerator } from "./moderatorScreen.fixtures";

/**
 * Allows motion. svelte/motion asks only once, while it loads, so this comes before the imports.
 */
vi.hoisted(() => {
  window.matchMedia = () =>
    Object.assign(new EventTarget(), { matches: false }) as MediaQueryList;
});

beforeEach(() => {
  currentLanguage.choose("en");
});

test("the Moderator's Pointer sets out after the countdown", async () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const { animation } = stubAnimate();
  const storage = emptyGameStorage();
  const game = nominated();
  storage.keepGame(game);
  const room = inMemoryRoom().host();
  renderModerator(room, storage);
  await openDrawer("Game");
  vi.advanceTimersByTime(5_000);
  const startVote = screen.getByRole("button", { name: "Start the vote" });
  const votingStarts = performance.now();

  await fireEvent.click(startVote);

  expect(animation.startTime).toBeCloseTo(votingStarts + 3_000);
});
