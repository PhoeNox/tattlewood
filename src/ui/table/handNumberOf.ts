// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PersonId } from "../../table/person";

/** The place of a raised Hand in the order in which all of them went up. */
export function handNumberOf(
  person: PersonId, raised: readonly PersonId[],
): number | undefined {
  const index = raised.indexOf(person);
  return index === -1 ? undefined : index + 1;
}
