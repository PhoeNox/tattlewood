// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { changeNotes, noNotes, withShortNotes, type PrivateNotes } from "./privateNotes";

test("no Guess takes the entry of the Seat away", () => {
  const notes: PrivateNotes = { ...noNotes, guesses: { s2: "lantern-thief", s3: "tide-reader" } };

  const withoutGuess = changeNotes(notes, { seat: "s2", guess: undefined });

  expect(withoutGuess.guesses).toEqual({ s3: "tide-reader" });
});

test("a Seat takes several short notes, each removed on its own", () => {
  const first = changeNotes(noNotes, { seat: "s1", addNote: "Quiet" });
  const second = changeNotes(first, { seat: "s1", addNote: "Quiet" });
  const third = changeNotes(second, { seat: "s1", addNote: "Loud" });
  const withoutOne = changeNotes(third, { seat: "s1", removeNote: 2 });
  const again = changeNotes(withoutOne, { seat: "s1", addNote: "Loud" });
  const without = [1, 3, 4].reduce(
    (notes, removeNote) => changeNotes(notes, { seat: "s1", removeNote }), again,
  );

  expect(again.notes).toEqual({
    s1: [{ id: 1, text: "Quiet" }, { id: 3, text: "Loud" }, { id: 4, text: "Loud" }],
  });
  expect(without.notes).toEqual({});
});

test("a note stored as one text for a Seat becomes one short note, and a blank one none", () => {
  const notes = {
    s1: "Watches the harbour\n", s2: " \n ", s3: [{ id: 2, text: "Already short" }],
  };

  const taken = withShortNotes({ guesses: { s1: "tide-reader" }, notes });

  expect(taken).toEqual({
    guesses: { s1: "tide-reader" },
    notes: {
      s1: [{ id: 1, text: "Watches the harbour" }],
      s3: [{ id: 2, text: "Already short" }],
    },
  });
});

test("a Bluff replaces the one before at its Seat, and no Bluff takes it away", () => {
  const first = changeNotes(noNotes, { seat: "s1", bluff: "goat-keeper" });
  const second = changeNotes(first, { seat: "s1", bluff: "net-mender" });
  const other = changeNotes(second, { seat: "s2", bluff: "tide-reader" });
  const none = changeNotes(other, { seat: "s1", bluff: undefined });

  expect(other.bluffs).toEqual({ s1: "net-mender", s2: "tide-reader" });
  expect(none.bluffs).toEqual({ s2: "tide-reader" });
});
