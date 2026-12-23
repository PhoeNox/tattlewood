// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { MediaMesh, MeshTalk } from "../media/mesh";
import { separatedNow } from "../talk/directConnection";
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
  const { people, separatedFrom } = ownTalk;
  const reached = new Set(people.filter((person) => !separatedFrom.includes(person)));
  return { size: people.length, reached };
}

/**
 * Tells the Moderator's browser whenever the direct connection to someone in the own talk is
 * missing. Such a report arrives before the connection can be back, because its signals take the
 * same way.
 */
export function reportSeparations({ talks, talk }: TalkControls, { others }: MediaMesh): void {
  function report() {
    const { ownTalk } = get(talks);
    if (ownTalk === undefined) return;
    const othersNow = get(others);
    separatedNow(ownTalk, othersNow).forEach((from) =>
      talk({ type: "reportSeparation", talk: ownTalk.id, from }));
  }

  talks.subscribe(report);
  others.subscribe(report);
}
