// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ShownTeam } from "./shownTeam";
import type { ToldRole } from "./toldRole";

/** A short note at the inner side of a Seat. */
export interface ShownTag {
  /** Unique among the tags of one Seat. */
  readonly id: number;
  readonly text: string;
}

/** What a Seat says about its Role, worded for the one who looks at the table. */
export interface SeatLabels {
  /** The name of a Role, shown on the disc. */
  readonly role?: string;
  /** Shown by its mark on the disc. */
  readonly team?: ShownTeam;
  /** The Role is only one that the reader has noted, not one they know to be held. */
  readonly isNoted?: boolean;
  /** A word on the disc below the name of the Role, such as "Bluff". */
  readonly caption?: string;
  /** Told in the tip of the disc, one below the other. */
  readonly told: readonly ToldRole[];
  /** Short lines under the name, such as "you". */
  readonly notes: readonly string[];
  /** The Moderator's Markers, or the short notes of the Player who looks at the table. */
  readonly tags?: readonly ShownTag[];
}
