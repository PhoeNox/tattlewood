// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { noNotes } from "../../table/privateNotes";

/** What the screen of a Player needs besides the view, for tests that are about something else. */
export const besidesView = {
  moderatorAway: false,
  clickCameTooLate: false,
  moderatorAhead: 0,
  notes: noNotes,
  mesh: fakeMesh(),
  onnote: () => {},
  onact: () => {},
};
