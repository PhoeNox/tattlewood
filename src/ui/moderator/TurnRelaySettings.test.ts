// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import type { TurnRelay } from "../../connection/turnRelay";
import { turnRelaySetting } from "./turnRelaySetting";
import TurnRelaySettings from "./TurnRelaySettings.svelte";

beforeEach(() => {
  localStorage.clear();
});

async function enter(user: ReturnType<typeof userEvent.setup>, url: string, username = "table") {
  await user.clear(screen.getByLabelText("Address"));
  await user.type(screen.getByLabelText("Address"), url);
  await user.clear(screen.getByLabelText("User name"));
  await user.type(screen.getByLabelText("User name"), username);
  await user.clear(screen.getByLabelText("Password"));
  await user.type(screen.getByLabelText("Password"), "hidden-word");
}

test("the Moderator enters, changes and removes a TURN relay, which the browser remembers", async () => {
  const user = userEvent.setup();
  const told: (TurnRelay | undefined)[] = [];
  const listen = () => turnRelaySetting.subscribe((turnRelay) => told.push(turnRelay));
  let stopListening = listen();
  render(TurnRelaySettings);
  await user.click(screen.getByText("TURN relay"));
  expect(screen.getByText(/to connect directly with each other/)).toBeVisible();
  expect(screen.getByText(/every Player who joins receives its credentials/)).toBeVisible();

  await enter(user, "turn:turn.example:3478");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const first = { url: "turn:turn.example:3478", username: "table", credential: "hidden-word" };
  expect(told).toEqual([undefined, first]);
  expect(await screen.findByText(/counts for every connection that opens from now on/))
    .toBeVisible();

  cleanup();
  stopListening();
  stopListening = listen();
  render(TurnRelaySettings);
  await user.click(screen.getByText("TURN relay"));
  expect(screen.getByLabelText("Address")).toHaveValue("turn:turn.example:3478");

  await enter(user, "turns:other.example:5349?transport=tcp", "group");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const second = {
    url: "turns:other.example:5349?transport=tcp", username: "group", credential: "hidden-word",
  };
  expect(told).toEqual([undefined, first, first, second]);

  await user.click(screen.getByRole("button", { name: "Remove" }));
  stopListening();
  expect(told).toEqual([undefined, first, first, second, undefined]);
  expect(screen.getByLabelText("Address")).toHaveValue("");
});
