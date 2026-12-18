// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { vi } from "vitest";

const realSetTimeout = globalThis.setTimeout;

const cryptoMethods = [
  "importKey", "deriveBits", "deriveKey", "encrypt", "decrypt", "digest",
] as const;

/**
 * Returns a function that waits until nothing is under way but timers. Encryption runs on other
 * threads and takes any time on a busy machine, so a fixed wait would end too early.
 */
export function watchForIdle(): () => Promise<void> {
  const spies = cryptoMethods.map((method) => vi.spyOn(crypto.subtle, method));
  const isEncrypting = () => spies.some(({ mock }) =>
    mock.settledResults.some(({ type }) => type === "incomplete"));
  return async () => {
    do {
      await new Promise((resolve) => realSetTimeout(resolve, 0));
    } while (isEncrypting());
  };
}
