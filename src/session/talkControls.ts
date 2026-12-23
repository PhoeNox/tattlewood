// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TalkAction } from "../talk/talkAction";
import type { TalksView } from "../talk/talksView";
import type { Readable } from "./readable";

/** What a page knows of the Private Talks, and does in them. */
export interface TalkControls {
  readonly talks: Readable<TalksView>;
  readonly talk: (action: TalkAction) => void;
}
