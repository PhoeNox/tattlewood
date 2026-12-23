// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** The store contract of Svelte: a listener gets the current value at once and every later one. */
export interface Readable<T> {
  subscribe(listener: (value: T) => void): () => void;
}

export interface Writable<T> extends Readable<T> {
  readonly set: (value: T) => void;
}

export function writable<T>(initial: T): Writable<T> {
  let current = initial;
  const listeners = new Set<{ notify: (value: T) => void }>();
  const set = (value: T) => {
    current = value;
    // a listener may set the next value, and the ones after it must not end up with this one
    listeners.forEach((listener) => listener.notify(current));
  };
  return {
    set,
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
