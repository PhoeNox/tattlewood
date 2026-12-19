// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { noNotes } from "../../table/privateNotes";

/** What the screen of a Player needs besides the view, for tests that are about something else. */
export const besidesView = {
  moderatorAway: false, notes: noNotes, others: [], onnote: () => {}, onact: () => {},
};
