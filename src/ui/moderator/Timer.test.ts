// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { act, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import { currentLanguage } from "../currentLanguage.svelte";
import { byDay, renderModerator } from "./moderatorScreen.fixtures";
import { rememberedTimer, rememberTimer } from "./timerSetting";

beforeEach(() => {
  localStorage.clear();
  currentLanguage.choose("en");
});

test("the Moderator starts a Timer before any game, stops it, and is offered the same the next time", async () => {
  const user = userEvent.setup();
  renderModerator(inMemoryRoom().host());
  const start = () => screen.getByRole("button", { name: "Start a timer" });
  const dialog = () => within(screen.getByRole("dialog", { name: "Timer" }));
  const minutes = () => dialog().getByRole("spinbutton", { name: "Minutes" });
  const message = () => dialog().getByRole("textbox", { name: "Message (optional)" });

  await user.click(start());
  expect(minutes()).toHaveValue(5);
  expect(message()).toHaveValue("Come back to the table");
  await user.click(dialog().getByRole("button", { name: "10" }));
  await user.clear(message());
  await user.type(message(), "Then we vote");
  await user.click(dialog().getByRole("button", { name: "Start" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("timer")).toHaveTextContent("10:00");
  expect(screen.getByText("Then we vote")).toBeVisible();

  await user.click(start());
  expect(minutes()).toHaveValue(10);
  await user.clear(minutes());
  await user.type(minutes(), "61");
  await user.click(dialog().getByRole("button", { name: "Start" }));
  expect(minutes()).toBeInvalid();
  await user.clear(minutes());
  await user.type(minutes(), "7");
  await user.clear(message());
  await user.keyboard("{Enter}");

  expect(screen.getByRole("timer")).toHaveTextContent("7:00");
  expect(screen.queryByText("Then we vote")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Stop the timer" }));
  expect(screen.queryByRole("timer")).toBeNull();
  expect(start()).toHaveFocus();
  expect(rememberedTimer("en")).toEqual({ minutes: 7, message: "" });
});

test("once its time is over, a notice with the message comes and goes, though the browser plays no tone, and no click lands on a step that has just moved", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => void vi.useRealTimers());
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  storage.keepGame(byDay());
  renderModerator(inMemoryRoom().host(), storage);
  rememberTimer({ minutes: 1, message: "Then we vote" });
  await user.click(screen.getByRole("button", { name: "Start a timer" }));
  await user.click(screen.getByRole("button", { name: "Start" }));
  const notice = () => screen.queryByText("Time is up")?.closest("[aria-live=polite]");
  expect(notice()).toBeUndefined();

  await act(() => vi.advanceTimersByTime(60_000));
  expect(notice()).toHaveTextContent("Time is up Then we vote");
  await user.click(screen.getByRole("button", { name: "Begin Night 2" }));
  expect(screen.getByRole("heading", { name: "Day 1" })).toBeVisible();
  await act(() => vi.advanceTimersByTime(3_000));

  expect(notice()).toBeUndefined();
});

test.each([
  { minutes: 0, message: "Come" },
  { minutes: 2.5, message: "Come" },
  { minutes: 61, message: "Come" },
  { minutes: 3, message: "a".repeat(81) },
])("a stored Timer that nobody could enter is not offered: %o", (stored) => {
  rememberTimer(stored);

  expect(rememberedTimer("de")).toEqual({ minutes: 5, message: "Kommt zurück an den Tisch" });
});
