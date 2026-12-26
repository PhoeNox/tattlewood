// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { getContext, setContext, type Snippet } from "svelte";

const keptInReachKey = Symbol("kept in reach");

/**
 * What is needed of the page while something lies over it. Once per page, for every `ScrollingBox`
 * below it, which shows it at its lower edge. It may be empty for a time.
 */
export function keepInReach(kept: () => Snippet): void {
  setContext(keptInReachKey, kept);
}

export function keptInReach(): Snippet | undefined {
  return getContext<(() => Snippet) | undefined>(keptInReachKey)?.();
}
