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

const largestKilobytes = 256;

/** The imported files of one kind. */
export class Library<T extends LibraryContent> {
  readonly #keyPrefix: string;
  readonly #read: (yaml: string) => ReadResult<T>;
  readonly #storage: BrowserStorage;

  constructor(
    kind: "rulebook" | "roleSet", read: (yaml: string) => ReadResult<T>, storage: BrowserStorage,
  ) {
    this.#keyPrefix = `tattlewood.${kind}.`;
    this.#read = read;
    this.#storage = storage;
  }

  contents(): T[] {
    const keys = this.#storage.keys().filter((key) => key.startsWith(this.#keyPrefix)).sort();
    return keys.flatMap((key) => {
      const result = this.#read(this.#storage.read(key) ?? "");
      return result.accepted ? [result.content] : [];
    });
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
