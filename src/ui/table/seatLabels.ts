// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ShownTeam } from "./shownTeam";
import type { ToldRole } from "./toldRole";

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
  /** Passed only to the Moderator's table. */
  readonly markers?: readonly string[];
}
