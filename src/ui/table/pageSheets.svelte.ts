// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext, untrack, type Snippet } from "svelte";

const pageSheetsKey = Symbol("page sheets");

/**
 * What lies open over the page. The page shows it, so that it stays while the drawer it was opened
 * from closes.
 */
export class PageSheets {
  shown = $state.raw<readonly Snippet[]>([]);

  /** For an effect, which with the function returned takes the sheet away again. */
  show(sheet: Snippet): () => void {
    this.shown = [...untrack(() => this.shown), sheet];
    return () => {
      this.shown = this.shown.filter((other) => other !== sheet);
    };
  }
}

/** Once per page, for all components below it. */
export function providePageSheets(): PageSheets {
  const sheets = new PageSheets();
  return setContext(pageSheetsKey, sheets);
}

export function pageSheets(): PageSheets {
  return getContext<PageSheets>(pageSheetsKey);
}
