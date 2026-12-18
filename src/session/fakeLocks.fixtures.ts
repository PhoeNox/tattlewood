// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** Exclusive Web Locks shared by the tabs of one browser, for jsdom, which has none. */
export function fakeLocks(): LockManager {
  const held = new Set<string>();
  const waiting = new Map<string, (() => void)[]>();

  async function request(name: string, ...rest: unknown[]): Promise<unknown> {
    const callback = rest.at(-1) as LockGrantedCallback<unknown>;
    const { ifAvailable = false } = (rest.length > 1 ? rest[0] : {}) as LockOptions;
    if (held.has(name)) {
      if (ifAvailable) return callback(null);
      const queue = waiting.get(name) ?? [];
      await new Promise<void>((resolve) => waiting.set(name, [...queue, resolve]));
    }
    held.add(name);
    try {
      return await callback({ name, mode: "exclusive" });
    } finally {
      const next = waiting.get(name)?.shift();
      if (next === undefined) held.delete(name);
      else next();
    }
  }

  return { request } as LockManager;
}
