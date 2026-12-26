// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { pageNoticeKey, type PageNotice } from "./pageNotice.svelte";

/** For components rendered without their screen, on a page that is told nothing. */
export function contextOfNotice(): Map<symbol, PageNotice> {
  return new Map([[pageNoticeKey, { current: undefined }]]);
}
