// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { cleanup, render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { rememberedTurnRelay } from "./turnRelaySetting";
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
  const onchange = vi.fn();
  render(TurnRelaySettings, { onchange });
  await user.click(screen.getByText("TURN relay"));
  expect(screen.getByText(/to connect directly with each other/)).toBeVisible();
  expect(screen.getByText(/every Player who joins receives its credentials/)).toBeVisible();

  await enter(user, "turn:turn.example:3478");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(rememberedTurnRelay()).toEqual({
    url: "turn:turn.example:3478", username: "table", credential: "hidden-word",
  });
  expect(await screen.findByText(/counts for every connection that opens from now on/)).toBeVisible();

  cleanup();
  render(TurnRelaySettings, { onchange });
  await user.click(screen.getByText("TURN relay"));
  expect(screen.getByLabelText("Address")).toHaveValue("turn:turn.example:3478");

  await enter(user, "turns:other.example:5349?transport=tcp", "group");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(rememberedTurnRelay()?.url).toBe("turns:other.example:5349?transport=tcp");
  expect(rememberedTurnRelay()?.username).toBe("group");

  await user.click(screen.getByRole("button", { name: "Remove" }));
  expect(rememberedTurnRelay()).toBeUndefined();
  expect(screen.getByLabelText("Address")).toHaveValue("");
  expect(onchange).toHaveBeenCalledTimes(3);
});

test.each([
  "https://turn.example",
  "turn:turn.example:abc",
  "turn:turn.example:70000",
  "turn:turn.example?transport=ws",
  "turn://turn.example:3478",
  "turn:table@turn.example",
])("the address %s is not saved", async (url) => {
  const user = userEvent.setup();
  render(TurnRelaySettings, { onchange: () => {} });
  await user.click(screen.getByText("TURN relay"));

  await enter(user, url);
  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(screen.getByText(/starts with turn: or turns:/)).toBeVisible();
  expect(rememberedTurnRelay()).toBeUndefined();
});
