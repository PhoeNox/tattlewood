// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { tick } from "svelte";
import { expect, onTestFinished, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { defaultChatSettings } from "../../content/chatSettings";
import { chatOf, setPlayerChats } from "../../session/chatTable.fixtures";
import type { PlayerSession } from "../../session/playerSession";
import {
  emptyGameStorage, everythingDelivered, fakeClock, moderatorOf, playerOf, seatEveryone,
} from "../../session/sessions.fixtures";
import { seatOf } from "../../session/talkTable.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
import JoinedScreen from "../join/JoinedScreen.svelte";
import { renderModerator } from "../moderator/moderatorScreen.fixtures";
import { renderedPlaces } from "../table/circleLayout.fixtures";

/** The Player writes to the other one as soon as their direct connection is there. */
async function writeToPlayer(writer: PlayerSession, reader: PlayerSession) {
  const to = await vi.waitFor(() => {
    const seat = seatOf(reader);
    expect(chatOf(writer, seat).lock).toBeUndefined();
    return seat;
  });
  writer.write(to, "I watch the harbour");
}

/** jsdom keeps fewer digits of a length than it is given. */
function rounded(...lengths: (string | number)[]) {
  return lengths.map((length) => Number.parseFloat(String(length)).toFixed(2));
}

/** Where each Envelope that is shown under this name stands, or nothing once it is gone. */
function envelopesNamed(name: string) {
  const shown = screen.queryByRole("img", { name });
  return [...shown?.querySelectorAll("svg") ?? []]
    .map(({ style }) => rounded(style.left, style.top));
}

/** Where an Envelope rests at this one of two Seats. */
function atSeat(index: number) {
  const { left, top } = renderedPlaces(2)[index].envelope;
  return rounded(left, top);
}

test("for whoever asked for less motion, the Envelope appears at both Seats of a Player's table without flying, and goes again", async () => {
  currentLanguage.choose("en");
  const room = inMemoryRoom();
  const clock = fakeClock();
  const moderator = moderatorOf(room.host(), undefined, clock);
  const anna = playerOf(room.join(), "Anna", undefined, clock);
  const ben = playerOf(room.join(), "Ben", undefined, clock);
  render(JoinedScreen, { session: anna });
  await everythingDelivered();
  seatEveryone(moderator);
  await setPlayerChats(moderator, { noticedBy: "everyone" });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void vi.useRealTimers());

  await writeToPlayer(ben, anna);

  await vi.waitFor(
    () => expect(envelopesNamed("Ben writes to Anna")).toEqual([atSeat(1), atSeat(0)]),
  );
  vi.advanceTimersByTime(1_500);
  await tick();
  expect(screen.queryByRole("img", { name: "Ben writes to Anna" })).not.toBeInTheDocument();
});

test("the Moderator is shown the Envelope at their table as well", async () => {
  currentLanguage.choose("de");
  const user = userEvent.setup();
  const storage = emptyGameStorage();
  const players = { ...defaultChatSettings.players, noticedBy: "everyone" as const };
  storage.keepGame({ ...emptyGame, chatSettings: { ...defaultChatSettings, players } });
  const room = inMemoryRoom();
  renderModerator(room.host(), storage);
  const anna = playerOf(room.join(), "Anna");
  const ben = playerOf(room.join(), "Ben");
  for (const name of ["Anna", "Ben"]) {
    await user.click(await screen.findByRole("button", { name: `${name} einen Platz geben` }));
  }

  await writeToPlayer(anna, ben);

  await vi.waitFor(
    () => expect(envelopesNamed("Anna schreibt an Ben")).toEqual([atSeat(0), atSeat(1)]),
  );
});
