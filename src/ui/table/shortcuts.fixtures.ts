// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { PageShortcuts, pageShortcutsKey } from "./shortcuts.svelte";

/** For components rendered without their page. */
export function contextOfShortcuts(): Map<symbol, PageShortcuts> {
  return new Map([[pageShortcutsKey, new PageShortcuts()]]);
}
