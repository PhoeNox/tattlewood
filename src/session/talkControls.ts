// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { MeshTalk } from "../media/mesh";
import type { TalkAction } from "../talk/talkAction";
import type { TalksView } from "../talk/talksView";
import type { Readable } from "./readable";

/** What a page knows of the Private Talks, and does in them. */
export interface TalkControls {
  readonly talks: Readable<TalksView>;
  readonly talk: (action: TalkAction) => void;
}

/** Whom the mesh of a page reaches in its own talk; nothing for a page at the table. */
export function meshTalkOf({ ownTalk }: TalksView): MeshTalk | undefined {
  if (ownTalk === undefined) return undefined;
  const reached = new Set(ownTalk.people);
  return { reached };
}
