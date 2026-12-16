// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom";
import { openPlayerSession } from "../../session/playerSession";
import ModeratorScreen from "./ModeratorScreen.svelte";

test("the Moderator copies the Invitation and sees who waits", async () => {
  const user = userEvent.setup();
  const room = inMemoryRoom();
  const hosted = room.host();
  render(ModeratorScreen, { room: hosted });
  expect(screen.getByText("Nobody is waiting.")).toBeVisible();
  expect(screen.getByLabelText("Invitation")).toHaveValue(hosted.invitation);

  await user.click(screen.getByRole("button", { name: "Copy Invitation" }));

  expect(await screen.findByText("Copied")).toBeVisible();
  await expect(navigator.clipboard.readText()).resolves.toBe(hosted.invitation);

  openPlayerSession(room.join(), "Anna");
  const ben = openPlayerSession(room.join(), "Ben");
  await screen.findByText("Ben");
  const names = () => within(screen.getByRole("list")).getAllByRole("listitem");
  expect(names().map((item) => item.textContent)).toEqual(["Anna", "Ben"]);

  ben.close();
  await vi.waitFor(() => expect(names().map((item) => item.textContent)).toEqual(["Anna"]));
});

test("without access to the clipboard the Invitation is selected for copying by hand", async () => {
  const user = userEvent.setup();
  render(ModeratorScreen, { room: inMemoryRoom().host() });
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  const field = screen.getByLabelText<HTMLInputElement>("Invitation");

  await user.click(screen.getByRole("button", { name: "Copy Invitation" }));

  expect(await screen.findByText(/copy it by hand/)).toBeVisible();
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
});
