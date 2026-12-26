// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import { defaultChatSettings } from "../../content/chatSettings";
import { chatOf } from "../../session/chatTable.fixtures";
import type { PlayerSession } from "../../session/playerSession";
import { emptyGameStorage, playerOf } from "../../session/sessions.fixtures";
import { seatOf } from "../../session/talkTable.fixtures";
import { emptyGame } from "../../table/game";
import { currentLanguage } from "../currentLanguage.svelte";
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
