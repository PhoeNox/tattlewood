// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { fakeMesh } from "../../media/fakeMesh.fixtures";
import { noNotes } from "../../table/privateNotes";
import { contextOfChats } from "../chat/pageChats.fixtures";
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
  const context = new Map([...contextOfTalks(), ...contextOfChats()] as [symbol, unknown][]);
  return render(PlayerScreen, { props, context });
}
