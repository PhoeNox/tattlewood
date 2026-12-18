// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { readonly, writable } from "svelte/store";

export type StorageTrouble = "blocked" | "full";

/**
 * The localStorage of the browser, or the memory of the page for whatever the browser refuses
 * to store. It never throws; `trouble` tells what the user has to know.
 */
export class BrowserStorage {
  readonly #access: () => Storage;
  readonly #tab?: EventTarget;
  readonly #unsaved = new Map<string, string>();
  readonly #trouble = writable<StorageTrouble | undefined>();
  readonly trouble = readonly(this.#trouble);

  /** The tab gets a `storage` event when another tab of the browser changes something. */
  constructor(access: () => Storage, tab?: EventTarget) {
    this.#access = access;
    this.#tab = tab;
  }

  /** The listener is told of changes by other tabs only; the result ends that. */
  onChangeElsewhere(key: string, listener: () => void): () => void {
    const onStorage = (event: Event) => {
      if ((event as StorageEvent).key === key) listener();
    };
    this.#tab?.addEventListener("storage", onStorage);
    return () => this.#tab?.removeEventListener("storage", onStorage);
  }

  read(key: string): string | null {
    return this.#unsaved.get(key) ?? this.#attempt((storage) => storage.getItem(key)) ?? null;
  }

  write(key: string, value: string) {
    this.#unsaved.set(key, value);
    this.#save(key, value);
  }

  remove(key: string) {
    this.#unsaved.delete(key);
    this.#attempt((storage) => {
      storage.removeItem(key);
      this.#settle();
    });
    for (const [unsavedKey, value] of [...this.#unsaved]) this.#save(unsavedKey, value);
  }

  keys(): string[] {
    const saved = this.#attempt((storage) =>
      Array.from({ length: storage.length }, (_, index) => storage.key(index) ?? ""));
    return [...new Set([...(saved ?? []), ...this.#unsaved.keys()])];
  }

  #save(key: string, value: string) {
    this.#attempt((storage) => {
      storage.setItem(key, value);
      this.#unsaved.delete(key);
      this.#settle();
    });
  }

  #settle() {
    if (this.#unsaved.size === 0) this.#trouble.set(undefined);
  }

  #attempt<T>(action: (storage: Storage) => T): T | undefined {
    try {
      return action(this.#access());
    } catch (error) {
      const isFull = error instanceof DOMException && error.name === "QuotaExceededError";
      this.#trouble.set(isFull ? "full" : "blocked");
      return undefined;
    }
  }
}

export const browserStorage = new BrowserStorage(() => localStorage, globalThis.window);
