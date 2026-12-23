// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { noNotes } from "../../table/privateNotes";
import { nothingOfTalks } from "../../talk/talksView";

/** What the screen of a Player needs besides the view, for tests that are about something else. */
export const besidesView = {
  moderatorAway: false,
  clickCameTooLate: false,
  notes: noNotes,
  mesh: fakeMesh(),
  talks: nothingOfTalks,
  onnote: () => {},
  onact: () => {},
  ontalk: () => {},
};
