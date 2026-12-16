// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import { importMessages as messages, type Message } from "./importMessages";
import type { Text } from "./text";
import type { ReadResult } from "./yamlFile";

export interface LibraryContent {
  id: string;
  name: Text;
}

export interface LibraryEntry<T> {
  content: T;
  imported: boolean;
}

const largestKilobytes = 256;

/** The shipped and imported files of one kind. */
export class Library<T extends LibraryContent> {
  readonly #keyPrefix: string;
  readonly #read: (yaml: string) => ReadResult<T>;
  readonly #shipped: T[];
  readonly #storage: BrowserStorage;

  constructor(
    kind: "rulebook" | "roleSet", read: (yaml: string) => ReadResult<T>, shipped: string[],
    storage: BrowserStorage,
  ) {
    this.#keyPrefix = `tattlewood.${kind}.`;
    this.#read = read;
    this.#shipped = this.#readAll(shipped);
    this.#storage = storage;
  }

  entries(): LibraryEntry<T>[] {
    const keys = this.#storage.keys().filter((key) => key.startsWith(this.#keyPrefix)).sort();
    const imported = this.#readAll(keys.map((key) => this.#storage.read(key) ?? ""));
    const importedIds = new Set(imported.map((content) => content.id));
    const shipped = this.#shipped.filter((content) => !importedIds.has(content.id));
    return [
      ...shipped.map((content) => ({ content, imported: false })),
      ...imported.map((content) => ({ content, imported: true })),
    ];
  }

  async import(file: Blob): Promise<ReadResult<T>> {
    if (file.size > largestKilobytes * 1024) return refused(messages.tooLarge(largestKilobytes));
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return refused(messages.unreadable);
    }
    const yaml = decodeUtf8(bytes);
    if (yaml === undefined) return refused(messages.notUtf8);
    const result = this.#read(yaml);
    if (result.accepted) this.#storage.write(this.#keyPrefix + result.content.id, yaml);
    return result;
  }

  remove(id: string) {
    this.#storage.remove(this.#keyPrefix + id);
  }

  #readAll(files: string[]): T[] {
    return files.flatMap((yaml) => {
      const result = this.#read(yaml);
      return result.accepted ? [result.content] : [];
    });
  }
}

function decodeUtf8(bytes: ArrayBuffer): string | undefined {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

function refused(message: Message): ReadResult<never> {
  return { accepted: false, errors: [{ line: 1, message }] };
}
