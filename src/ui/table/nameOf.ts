// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { textIn, type Text } from "../../content/text";
import type { Language } from "../../language";

/** The name of a Role, Role Type or Team, or nothing when there is none with this id. */
export function nameOf(
  named: readonly { id: string; name: Text }[] | undefined, id: string | undefined,
  language: Language,
): string | undefined {
  const found = named?.find((other) => other.id === id);
  return found && textIn(found.name, language);
}
