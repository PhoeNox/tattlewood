// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Life } from "../../table/life";
import type { ShownVote } from "../../table/shownVote";
import type { NominationPart } from "./nominationPart";
import type { ShownTeam } from "./shownTeam";
import type { ToldRole } from "./toldRole";

/** A short note at the inner side of a Seat. */
export interface ShownTag {
  /** Unique among the tags of one Seat. */
  readonly id: number;
  readonly text: string;
  /** Names the click on it, which takes it away. */
  readonly removeName: string;
}

/** What a Seat says about its Role. */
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
}

/** What a Seat shows of the game, worded for the one who looks at the table. */
export interface ShownSeat extends SeatLabels {
  readonly playerName: string;
  /** A Pending Death only at the Moderator's table. */
  readonly life: Life;
  /** Shown only for the dead, because the living always can. */
  readonly canVote: boolean;
  /** In the open Nomination. */
  readonly part?: NominationPart;
  /** Raised in the running Vote. A Hand to speak is no part of what the game shows of a Seat. */
  readonly hand: boolean;
  /** Shown on the disc instead of the Role. */
  readonly vote?: ShownVote;
  /** Nobody sits there at the moment, which only the Moderator is told. */
  readonly absent?: boolean;
  /** The Moderator's Markers, or the short notes of the Player who looks at the table. */
  readonly tags: readonly ShownTag[];
  /** Names the plus, which adds a tag. */
  readonly addTagName: string;
}
