// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Team, TeamId } from "../../content/rulebook";
import type { Language } from "../../language";
import { nameOf } from "./nameOf";

/** How a Team is told from the others, by a mark as well as by its colour. */
export interface ShownTeam {
  readonly name: string;
  /** Any CSS colour. */
  readonly colour: string;
  /** The path of a shape around 0,0 that stays within 7 of it. */
  readonly mark: string;
}

const colours = [1, 2, 3, 4, 5, 6].map((number) => `var(--team-${number})`);

/** One more than colours, so that the pairs start over only after 42 Teams. */
const marks = [
  "M0-5a5 5 0 1 0 .01 0z",
  "M0-6.5 6 4.5H-6z",
  "M-4.5-4.5h9v9h-9z",
  "M-2-6h4v4h4v4h-4v4h-4v-4h-4v-4h4z",
  "M0-7 1.8-2.4 6.7-2.2 2.9.9 4.1 5.7 0 3-4.1 5.7-2.9.9-6.7-2.2-1.8-2.4z",
  "M0-7 5 0 0 7-5 0z",
  "M-5.5-4.5h11v3h-11zM-5.5 1.5h11v3h-11z",
];

/** Undefined without a Team of this id. */
export function shownTeam(
  teams: readonly Team[], team: TeamId | undefined, language: Language,
): ShownTeam | undefined {
  const name = nameOf(teams, team, language);
  if (name === undefined) return undefined;
  const place = teams.findIndex(({ id }) => id === team);
  return { name, colour: colours[place % colours.length], mark: marks[place % marks.length] };
}
