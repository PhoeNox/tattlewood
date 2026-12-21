// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OwnMedia } from "../../media/mesh";
import { noNotes } from "../../table/privateNotes";

const own: OwnMedia = {
  takesPart: true, replaced: false, microphone: "off", camera: "off", speaking: false,
};

/** What the screen of a Player needs besides the view, for tests that are about something else. */
export const besidesView = {
  moderatorAway: false,
  notes: noNotes,
  own,
  others: [],
  camerasHidden: false,
  onnote: () => {},
  onact: () => {},
};
