// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { changeNotes, type PrivateNotes } from "./privateNotes";

test("no Guess and an empty note take the entry of the Seat away", () => {
  const notes: PrivateNotes = {
    guesses: { s2: "lantern-thief", s3: "tide-reader" },
    notes: { s2: "Quiet", s3: "Loud" },
  };

  const withoutGuess = changeNotes(notes, { seat: "s2", guess: undefined });
  const withoutNote = changeNotes(withoutGuess, { seat: "s3", note: "" });

  expect(withoutNote).toEqual({ guesses: { s3: "tide-reader" }, notes: { s2: "Quiet" } });
});
