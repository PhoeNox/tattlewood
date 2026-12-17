// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { emptyGame } from "../../table/game";
import { viewFor } from "../../table/playerView";
import { noNotes } from "../../table/privateNotes";
import type { Snapshot } from "../../table/snapshot";
import { currentLanguage } from "../currentLanguage.svelte";
import PlayerScreen from "./PlayerScreen.svelte";

beforeEach(() => currentLanguage.choose("en"));

const snapshot: Snapshot = {
  madeAt: Date.UTC(2026, 11, 17, 21, 14),
  phase: { kind: "night", number: 2 },
  seats: [
    {
      playerName: "Anna",
      trueRole: { de: "Verwirrter Küfer", en: "Muddled Cooper" },
      believedRole: { de: "Gezeitenleserin", en: "Tide Reader" },
      team: { de: "Inselvolk", en: "Islanders" },
      life: "pendingDeath",
      markers: [{ de: "Geborgen", en: "Sheltered" }, "Owes a favour"],
    },
    { playerName: "Ben", life: "dead", markers: [] },
  ],
};

function screenWith(snapshotOfAnna: Snapshot | undefined) {
  const seats = [
    { id: "s1", playerName: "Anna", snapshot: snapshotOfAnna },
    { id: "s2", playerName: "Ben" },
  ];
  const view = viewFor({ ...emptyGame, seats }, "s1");
  const unused = { moderatorAway: false, notes: noNotes, onnote: () => {}, onact: () => {} };
  return render(PlayerScreen, { view, ...unused });
}

function rowsOf(dialog: HTMLElement): string[][] {
  return within(dialog).getAllByRole("row").map((row) =>
    within(row).queryAllByRole("cell").map((cell) => cell.textContent?.trim() ?? ""));
}

test("a Player opens their Snapshot, closes it and opens it again", async () => {
  const user = userEvent.setup();
  screenWith(snapshot);

  await user.click(screen.getByRole("button", { name: "View Snapshot" }));

  const dialog = screen.getByRole("dialog", { name: "Snapshot" });
  expect(within(dialog).getByText(/^As of Night 2, /)).toBeInTheDocument();
  expect(rowsOf(dialog).slice(1)).toEqual([
    ["Muddled Cooper, believes Tide Reader", "Islanders", "death pending", "Sheltered, Owes a favour"],
    ["", "", "dead", ""],
  ]);
  expect(within(dialog).getAllByRole("rowheader").map((cell) => cell.textContent))
    .toEqual(["Anna", "Ben"]);
  expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "View Snapshot" })).toHaveFocus();

  await user.click(screen.getByRole("button", { name: "View Snapshot" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a Player without a Snapshot is offered none", () => {
  screenWith(undefined);

  expect(screen.queryByRole("button", { name: "View Snapshot" })).not.toBeInTheDocument();
});
