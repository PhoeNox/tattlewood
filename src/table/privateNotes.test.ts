// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { changeNotes, noNotes, type PrivateNotes } from "./privateNotes";

test("no Guess and an empty note take the entry of the Seat away", () => {
  const notes: PrivateNotes = {
    guesses: { s2: "lantern-thief", s3: "tide-reader" },
    notes: { s2: "Quiet", s3: "Loud" },
  };

  const withoutGuess = changeNotes(notes, { seat: "s2", guess: undefined });
  const withoutNote = changeNotes(withoutGuess, { seat: "s3", note: "" });

  expect(withoutNote).toEqual({ guesses: { s3: "tide-reader" }, notes: { s2: "Quiet" } });
});

test("a Bluff replaces the one before at its Seat, and no Bluff takes it away", () => {
  const first = changeNotes(noNotes, { seat: "s1", bluff: "goat-keeper" });
  const second = changeNotes(first, { seat: "s1", bluff: "net-mender" });
  const other = changeNotes(second, { seat: "s2", bluff: "tide-reader" });
  const none = changeNotes(other, { seat: "s1", bluff: undefined });

  expect(other.bluffs).toEqual({ s1: "net-mender", s2: "tide-reader" });
  expect(none.bluffs).toEqual({ s2: "tide-reader" });
});
