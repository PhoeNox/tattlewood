// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { MediaMesh } from "../media/mesh";
import type { Readable } from "../shared/readable";
import { separatedNow } from "../talk/directConnection";
import type { TalkAction } from "../talk/talkAction";
import type { TalksView } from "../talk/talksView";

/** What a page knows of the Private Talks, and does in them. */
export interface TalkControls {
  readonly talks: Readable<TalksView>;
  readonly talk: (action: TalkAction) => void;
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
