// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { theModerator, type PersonId } from "../table/person";
import {
  separatedFrom, withoutMember, withSeparation, type TableCameras, type Talk, type Talks,
} from "./talks";

/**
 * What must hold after every change, whatever caused it: the Moderator is separated from everyone
 * whom their page does not reach, whoever is separated from everyone else in their talk is back at
 * the table, and by night no Players stay behind together. That is no leaving by choice, so their
 * Talk Requests stay open.
 */
export function settled(
  talks: Talks, cameras: TableCameras, unreached: readonly PersonId[],
): Talks {
  const separated = withSeparationsOfModerator(talks, unreached);
  const together = separated.talks.flatMap(isolatedIn).reduce(withoutMember, separated);
  return cameras === "shown" ? together : withoutTalksOfPlayers(together);
}

function withSeparationsOfModerator(talks: Talks, unreached: readonly PersonId[]): Talks {
  return unreached.reduce((all, person) => withSeparation(all, theModerator, person), talks);
}

/** Whoever is alone in a talk is separated from nobody. */
function isolatedIn(talk: Talk): PersonId[] {
  const others = talk.people.length - 1;
  return talk.people.filter((person) =>
    others > 0 && separatedFrom(talk, person).length === others);
}

function withoutTalksOfPlayers(talks: Talks): Talks {
  const ofModerator = talks.talks.filter(({ people }) => people.includes(theModerator));
  return { ...talks, talks: ofModerator };
}
