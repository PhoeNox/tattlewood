// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext } from "svelte";
import type { TableNotice } from "../../session/tableNotice";

export interface PageNotice {
  readonly current: TableNotice | undefined;
}

/** For tests, which provide without a screen. */
export const pageNoticeKey = Symbol("page notice");

/** Once per screen, for all components below it. */
export function providePageNotice(notice: () => TableNotice | undefined): void {
  const provided: PageNotice = {
    get current() { return notice(); },
  };
  setContext(pageNoticeKey, provided);
}

export function pageNotice(): PageNotice {
  const page = getContext<PageNotice | undefined>(pageNoticeKey);
  if (page === undefined) {
    throw new Error("A notice needs a screen above it that calls providePageNotice().");
  }
  return page;
}
