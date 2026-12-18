// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ReadResult } from "../yamlFile";

export function contentOf<T>(result: ReadResult<T>): T {
  if (!result.accepted) throw new Error(JSON.stringify(result.errors));
  return result.content;
}
