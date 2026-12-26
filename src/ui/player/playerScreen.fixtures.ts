// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import type { PlayerView } from "../../table/playerView";
import { changeNotes, noNotes, type NoteChange } from "../../table/privateNotes";
import { contextOfChats } from "../chat/pageChats.fixtures";
import { contextOfNotice } from "../table/pageNotice.fixtures";
import { contextOfTalks } from "../talk/pageTalks.fixtures";
import PlayerScreen from "./PlayerScreen.svelte";

type PlayerScreenProps = ComponentProps<typeof PlayerScreen>;

/** What the screen of a Player needs besides the view, for tests that are about something else. */
const besidesView = {
  moderatorAway: false,
  clickCameTooLate: false,
  notes: noNotes,
  mesh: fakeMesh(),
  onnote: () => {},
  onact: () => {},
};

export function renderPlayer(
  given: Pick<PlayerScreenProps, "view"> & Partial<PlayerScreenProps>,
) {
  const props = { ...besidesView, ...given };
  const context = new Map<symbol, unknown>([
    ...contextOfTalks(), ...contextOfChats(), ...contextOfNotice(),
  ]);
  return render(PlayerScreen, { props, context });
}

/** A screen whose notes follow what is noted, as they do with a session. */
export function renderNoting(view: PlayerView) {
  let notes = noNotes;
  const onnote = (change: NoteChange) => {
    notes = changeNotes(notes, change);
    void rerender({ notes });
  };
  const { rerender } = renderPlayer({ view, notes, onnote });
  return { rerender, noted: () => notes };
}
