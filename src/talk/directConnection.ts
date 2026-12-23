// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OtherMedia } from "../media/mesh";
import { personOf } from "../media/presence";
import type { PersonId } from "../table/person";
import type { OwnTalk } from "./talksView";

/**
 * Whoever takes part, but has lost the direct connection to this page or never got one. The first
 * attempt still runs for a moment after a page was opened, and says nothing yet.
 */
export function withoutConnection(others: readonly OtherMedia[]): PersonId[] {
  return others
    .filter(({ connection, isRetry }) => connection === "failed" || isRetry === true)
    .map(({ presence }) => personOf(presence));
}

/**
 * The people in the own talk whose direct connection to this page is missing, of whom the
 * Moderator's browser does not know it yet.
 */
export function separatedNow(
  { people, separatedFrom }: OwnTalk, others: readonly OtherMedia[],
): PersonId[] {
  return withoutConnection(others).filter((person) =>
    people.includes(person) && !separatedFrom.includes(person));
}
