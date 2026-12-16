// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { get } from "svelte/store";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom";
import { ConnectionFailed } from "../../connection/room";
import { openModeratorSession } from "../../session/moderatorSession";
import JoinScreen from "./JoinScreen.svelte";

test("a Player is told who sees what before anything is connected, then joins by name", async () => {
  const room = inMemoryRoom();
  const moderator = openModeratorSession(room.host());
  const openRoom = vi.fn(room.join);
  render(JoinScreen, { openRoom });

  expect(screen.getByText(/can see each other’s IP address/)).toBeVisible();
  expect(screen.getByText(/Public relays .* encrypted/)).toBeVisible();
  const join = screen.getByRole("button", { name: "Join" });
  await userEvent.type(screen.getByLabelText("Your name"), "   ");
  await userEvent.click(join);
  expect(openRoom).not.toHaveBeenCalled();

  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");

  expect(await screen.findByText(/The Moderator will give you a Seat/)).toBeVisible();
  expect(get(moderator.arrivals).map((arrival) => arrival.playerName)).toEqual(["Anna"]);
});

test("a Player is told when the Moderator cannot be reached", async () => {
  const joined = inMemoryRoom().join();
  const connect = vi.fn(joined.connect).mockRejectedValueOnce(new ConnectionFailed());
  render(JoinScreen, { openRoom: () => ({ ...joined, connect }) });

  await userEvent.type(screen.getByLabelText("Your name"), "Anna{Enter}");

  expect(await screen.findByText(/keeps trying/)).toBeVisible();
});
