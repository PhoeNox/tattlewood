// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  isAlias, isMap, isScalar, isSeq, LineCounter, parseDocument, type Document, type Node,
  type YAMLMap,
} from "yaml";
import {
  importMessages as messages, syntaxMessage, type Message, type NameKind,
} from "./importMessages";
import type { Text } from "./text";

export interface FileError {
  line: number;
  message: Message;
}

export type ReadResult<T> =
  | { accepted: true; content: T; notice?: Message }
  | { accepted: false; errors: FileError[] };

/** Reads one value of a file; what is wrong with it goes into the report. */
export type Read<T> = (node: Node, report: Report) => T | undefined;

type Fields = Record<string, Read<unknown>>;
type ContentOf<F extends Fields> = { [K in keyof F]: F[K] extends Read<infer T> ? T : never };

interface Entry {
  key: Node;
  value: Node | null;
}

const supportedVersion = 1;
const mostErrors = 1000;

function startOf(node: Node) {
  return node.range?.[0] ?? 0;
}

class Report {
  readonly errors: FileError[] = [];
  readonly #yaml: string;
  readonly #lineAt: (offset: number) => number;
  readonly #partlyUnreadable: boolean;
  readonly #definitions = new Map<NameKind, Map<string, number>>();
  readonly #finalChecks: (() => void)[] = [];

  constructor(yaml: string, lineAt: (offset: number) => number, partlyUnreadable: boolean) {
    this.#yaml = yaml;
    this.#lineAt = lineAt;
    this.#partlyUnreadable = partlyUnreadable;
  }

  get isFull() {
    return this.errors.length >= mostErrors;
  }

  error(node: Node, message: Message): undefined {
    const start = startOf(node);
    this.#errorAt(start, message);
  }

  /** For a sign such as an anchor, which may stand on a line above its value. */
  errorBefore(node: Node, sign: string, message: Message) {
    const start = startOf(node);
    const signStart = this.#yaml.lastIndexOf(sign, start);
    this.#errorAt(signStart === -1 ? start : signStart, message);
  }

  #errorAt(offset: number, message: Message) {
    const line = this.#lineAt(offset);
    if (!this.isFull) this.errors.push({ line, message });
  }

  #lineOf(node: Node) {
    const start = startOf(node);
    return this.#lineAt(start);
  }

  /** What seems absent may stand in a part of the file that could not be read. */
  absence(node: Node, message: Message): undefined {
    if (!this.#partlyUnreadable) this.error(node, message);
  }

  duplicateKey(key: string, node: Node, first: Node) {
    const firstLine = this.#lineOf(first);
    const message = messages.duplicateKey(key, firstLine);
    this.error(node, message);
  }

  define(kind: NameKind, name: string, node: Node) {
    const names = this.namesOf(kind);
    const firstLine = names.get(name);
    if (firstLine === undefined) {
      const line = this.#lineOf(node);
      names.set(name, line);
      return;
    }
    const message = messages.duplicateName(kind, name, firstLine);
    this.error(node, message);
  }

  refer(kind: NameKind, name: string, node: Node) {
    this.finally(() => {
      const isDefined = this.namesOf(kind).has(name);
      const message = messages.unknownName(kind, name);
      if (!isDefined) this.absence(node, message);
    });
  }

  namesOf(kind: NameKind) {
    const names = this.#definitions.get(kind) ?? new Map<string, number>();
    this.#definitions.set(kind, names);
    return names;
  }

  finally(check: () => void) {
    this.#finalChecks.push(check);
  }

  runFinalChecks() {
    for (const check of this.#finalChecks) check();
  }
}

export function readYamlFile<T>(yaml: string, readContent: Read<T>): ReadResult<T> {
  const lineCounter = new LineCounter();
  // The library compares each key with every other one, which takes minutes for a hostile file.
  const document = parseDocument(yaml, { lineCounter, prettyErrors: false, uniqueKeys: false });
  const lineAt = (offset: number) => Math.max(1, lineCounter.linePos(offset).line);

  const syntaxErrors = syntaxErrorsOf(document, lineAt);
  const root = document.contents;
  const decisiveError = findDecisiveError(document, root, lineAt);
  if (decisiveError) return { accepted: false, errors: [decisiveError] };
  if (root === null) return rejected(syntaxErrors, [{ line: 1, message: messages.empty }]);

  const report = new Report(yaml, lineAt, syntaxErrors.length > 0);
  const content = readValue(root, readContent, report, messages.empty, root);
  report.runFinalChecks();
  if (content !== undefined && syntaxErrors.length + report.errors.length === 0) {
    return { accepted: true, content };
  }
  return rejected(syntaxErrors, report.errors);
}

function syntaxErrorsOf(document: Document, lineAt: (offset: number) => number): FileError[] {
  const firstPerLine = new Map<number, FileError>();
  for (const { code, pos } of [...document.errors, ...document.warnings]) {
    const line = lineAt(pos[0]);
    if (!firstPerLine.has(line)) firstPerLine.set(line, { line, message: syntaxMessage(code) });
  }
  return [...firstPerLine.values()];
}

/** An error that makes every other one meaningless. */
function findDecisiveError(
  document: Document, root: Node | null, lineAt: (offset: number) => number,
): FileError | undefined {
  if (document.errors.some((error) => error.code === "RESOURCE_EXHAUSTION")) {
    return { line: 1, message: syntaxMessage("RESOURCE_EXHAUSTION") };
  }
  const version = isMap(root) ? root.get("formatVersion", true) : undefined;
  if (isScalar(version) && Number.isInteger(version.value) && version.value !== supportedVersion) {
    const message = messages.unsupportedVersion(version.value as number, supportedVersion);
    const start = startOf(version);
    return { line: lineAt(start), message };
  }
  return undefined;
}

function rejected(syntaxErrors: FileError[], contentErrors: FileError[]): ReadResult<never> {
  const unreadableLines = new Set(syntaxErrors.map((error) => error.line));
  const others = contentErrors.filter((error) => !unreadableLines.has(error.line));
  const all = [...syntaxErrors, ...others].sort((a, b) => a.line - b.line);
  const errors = all.slice(0, mostErrors);
  const last = errors.at(-1);
  const isCutOff = contentErrors.length >= mostErrors || all.length > mostErrors;
  if (last && isCutOff) errors.push({ line: last.line, message: messages.moreErrors });
  return { accepted: false, errors };
}

function readValue<T>(
  node: Node | null, read: Read<T>, report: Report, ifEmpty: Message, owner: Node,
): T | undefined {
  if (isAlias(node)) return report.error(node, messages.alias);
  const isEmpty = node === null || (isScalar(node) && node.value === null);
  const isMarked = node?.anchor !== undefined || node?.tag !== undefined;
  if (node?.anchor !== undefined) report.errorBefore(node, `&${node.anchor}`, messages.anchor);
  if (node?.tag !== undefined) report.errorBefore(node, "!", messages.tag);
  if (isEmpty) return isMarked ? undefined : report.absence(owner, ifEmpty);
  return read(node, report);
}

function entriesOf(map: YAMLMap, report: Report): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const pair of map.items) {
    const key = pair.key as Node | null;
    const name = isScalar(key) ? String(key.value) : undefined;
    if (!key || name === undefined) {
      report.error(key ?? map, messages.keyIsNoWord);
      continue;
    }
    const earlier = entries.get(name);
    if (earlier) report.duplicateKey(name, key, earlier.key);
    else entries.set(name, { key, value: pair.value as Node | null });
  }
  return entries;
}

export function record<R extends Fields, O extends Fields = Record<never, never>>(
  required: R, optional?: O,
): Read<ContentOf<R> & Partial<ContentOf<O>>> {
  return recordWith(required, optional, (key, name, possibleKeys, report) => {
    const message = messages.unknownKey(name, possibleKeys);
    report.error(key, message);
  });
}

/** For a foreign format, whose other keys mean nothing here. */
export function openRecord<O extends Fields>(optional: O): Read<Partial<ContentOf<O>>> {
  return recordWith({}, optional, () => undefined);
}

function recordWith<R extends Fields, O extends Fields>(
  required: R,
  optional: O | undefined,
  onUnknownKey: (key: Node, name: string, possibleKeys: string[], report: Report) => void,
): Read<ContentOf<R> & Partial<ContentOf<O>>> {
  const fields = new Map<string, Read<unknown>>(Object.entries({ ...required, ...optional }));
  const possibleKeys = [...fields.keys()];
  return (node, report) => {
    if (!isMap(node)) return report.error(node, messages.expectedKeys);
    const entries = entriesOf(node, report);
    for (const key of Object.keys(required)) {
      const message = messages.missingKey(key);
      if (!entries.has(key)) report.absence(node, message);
    }
    const content: Record<string, unknown> = {};
    for (const [name, { key, value }] of entries) {
      const read = fields.get(name);
      if (read) {
        const ifEmpty = messages.missingValue(name);
        content[name] = readValue(value, read, report, ifEmpty, key);
      } else {
        onUnknownKey(key, name, possibleKeys, report);
      }
    }
    return content as ContentOf<R> & Partial<ContentOf<O>>;
  };
}

/** One value for each name of a kind that the file defines. */
export function recordPerName<T>(kind: NameKind, read: Read<T>): Read<Record<string, T>> {
  return (node, report) => {
    if (!isMap(node)) return report.error(node, messages.expectedKeys);
    const entries = entriesOf(node, report);
    report.finally(() => {
      for (const name of report.namesOf(kind).keys()) {
        if (report.isFull) return;
        if (!entries.has(name)) report.absence(node, messages.missingKey(name));
      }
    });
    const content = [...entries].map(([name, { key, value }]) => {
      report.refer(kind, name, key);
      return [name, readValue(value, read, report, messages.missingValue(name), key)];
    });
    return Object.fromEntries(content) as Record<string, T>;
  };
}

export function list<T>(read: Read<T>): Read<T[]> {
  return (node, report) => {
    if (!isSeq(node)) return report.error(node, messages.expectedList);
    const items = node.items as (Node | null)[];
    return items.map((item) =>
      readValue(item, read, report, messages.emptyEntry, item ?? node) as T);
  };
}

export function oneOf<const V extends string | number>(...values: V[]): Read<V> {
  return (node, report) => {
    const value = isScalar(node) ? values.find((possible) => possible === node.value) : undefined;
    return value ?? report.error(node, messages.expectedOneOf(values));
  };
}

export const formatVersion = oneOf(supportedVersion);

export function wholeNumber(smallest: number): Read<number> {
  return (node, report) => {
    const value = isScalar(node) ? node.value : undefined;
    const fits = typeof value === "number" && Number.isSafeInteger(value) && value >= smallest;
    return fits ? value : report.error(node, messages.expectedNumber(smallest));
  };
}

export const plainText: Read<string> = (node, report) => {
  const value = isScalar(node) ? node.value : undefined;
  if (typeof value !== "string") return report.error(node, messages.expectedText);
  return value.trim() === "" ? report.error(node, messages.emptyText) : value;
};

const textPerLanguage = record({}, { de: plainText, en: plainText });

export const text: Read<Text> = (node, report) => {
  if (!isMap(node)) return plainText(node, report);
  return node.items.length > 0
    ? textPerLanguage(node, report)
    : report.error(node, messages.emptyText);
};

export const id: Read<string> = (node, report) => {
  const value = plainText(node, report);
  if (value === undefined) return undefined;
  if (value in {}) return report.error(node, messages.reservedId(value));
  const isWord = /^[\p{L}\p{M}\p{N}_-]+$/u.test(value);
  return isWord ? value : report.error(node, messages.invalidId(value));
};

/** A value that defines a name, so that it may occur only once per kind. */
export function defining<T extends string | number>(kind: NameKind, read: Read<T>): Read<T> {
  return (node, report) => {
    if (isScalar(node)) report.define(kind, String(node.value), node);
    return read(node, report);
  };
}

export function reference(kind: NameKind): Read<string> {
  return (node, report) => {
    const name = plainText(node, report);
    if (name !== undefined) report.refer(kind, name, node);
    return name;
  };
}
