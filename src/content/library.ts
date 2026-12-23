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

/** Content without a name of its own takes `nameIfNone`, also as its id. */
type ReadContent<T> = (file: string, nameIfNone: string) => ReadResult<T>;

const largestKilobytes = 256;

/** The imported files of one kind. */
export class Library<T extends LibraryContent> {
  readonly #keyPrefix: string;
  readonly #read: ReadContent<T>;
  readonly #storage: BrowserStorage;

  constructor(
    kind: "rulebook" | "roleSet", read: ReadContent<T>, storage: BrowserStorage,
  ) {
    this.#keyPrefix = `tattlewood.${kind}.`;
    this.#read = read;
    this.#storage = storage;
  }

  contents(): T[] {
    const keys = this.#storage.keys().filter((key) => key.startsWith(this.#keyPrefix)).sort();
    return keys.flatMap((key) => {
      const file = this.#storage.read(key) ?? "";
      const id = key.slice(this.#keyPrefix.length);
      const result = this.#read(file, id);
      return result.accepted ? [result.content] : [];
    });
  }

  async import(file: File): Promise<ReadResult<T>> {
    if (file.size > largestKilobytes * 1024) return refused(messages.tooLarge(largestKilobytes));
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return refused(messages.unreadable);
    }
    const yaml = decodeUtf8(bytes);
    if (yaml === undefined) return refused(messages.notUtf8);
    const nameIfNone = file.name.replace(/\.[^.]*$/, "");
    const result = this.#read(yaml, nameIfNone);
    if (result.accepted) this.#storage.write(this.#keyPrefix + result.content.id, yaml);
    return result;
  }

  remove(id: string) {
    this.#storage.remove(this.#keyPrefix + id);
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
