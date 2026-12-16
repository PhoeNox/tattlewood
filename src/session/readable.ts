// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** The store contract of Svelte: a listener gets the current value at once and every later one. */
export interface Readable<T> {
  subscribe(listener: (value: T) => void): () => void;
}

export interface Writable<T> extends Readable<T> {
  readonly set: (value: T) => void;
  readonly update: (change: (value: T) => T) => void;
}

export function writable<T>(initial: T): Writable<T> {
  let current = initial;
  const listeners = new Set<{ notify: (value: T) => void }>();
  const set = (value: T) => {
    current = value;
    listeners.forEach((listener) => listener.notify(value));
  };
  return {
    set,
    update: (change) => set(change(current)),
    subscribe: (notify) => {
      const listener = { notify };
      listeners.add(listener);
      notify(current);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
