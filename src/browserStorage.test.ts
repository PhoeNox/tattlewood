// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { beforeEach, expect, test } from "vitest";
import { BrowserStorage, type StorageTrouble } from "./browserStorage";

let saved: Map<string, string>;
let trouble: StorageTrouble | undefined;
let capacity: number;

beforeEach(() => {
  saved = new Map();
  capacity = Infinity;
});

const browser = {
  get length() {
    return saved.size;
  },
  key: (index: number) => [...saved.keys()][index] ?? null,
  getItem: (key: string) => saved.get(key) ?? null,
  setItem(key: string, value: string) {
    const isNew = !saved.has(key);
    if (isNew && saved.size >= capacity) throw new DOMException("full", "QuotaExceededError");
    saved.set(key, value);
  },
  removeItem: (key: string) => void saved.delete(key),
  clear: () => saved.clear(),
};

function openStorage(access: () => Storage) {
  const storage = new BrowserStorage(access);
  storage.trouble.subscribe((value) => (trouble = value));
  return storage;
}

test("values are kept in the browser", () => {
  openStorage(() => browser).write("a", "1");

  const later = openStorage(() => browser);
  expect(later.read("a")).toBe("1");
  expect(later.keys()).toEqual(["a"]);
  later.remove("a");
  expect(later.read("a")).toBeNull();
  expect(trouble).toBeUndefined();
});

test("blocked storage keeps values for this visit and says so", () => {
  const storage = openStorage(() => {
    throw new DOMException("denied", "SecurityError");
  });

  expect(storage.read("a")).toBeNull();
  expect(trouble).toBe("blocked");
  storage.write("a", "1");
  expect(storage.read("a")).toBe("1");
  expect(storage.keys()).toEqual(["a"]);
  storage.remove("a");
  expect(storage.keys()).toEqual([]);
  expect(trouble).toBe("blocked");
});

test("full storage holds a value back until there is room", () => {
  capacity = 1;
  const storage = openStorage(() => browser);
  storage.write("a", "1");
  storage.write("b", "2");

  expect(trouble).toBe("full");
  expect(storage.read("b")).toBe("2");
  expect(storage.keys()).toEqual(["a", "b"]);

  storage.remove("a");

  expect(trouble).toBeUndefined();
  expect([...saved]).toEqual([["b", "2"]]);
});

test("giving up the value that did not fit ends the trouble", () => {
  capacity = 1;
  const storage = openStorage(() => browser);
  storage.write("a", "1");
  storage.write("b", "2");

  storage.remove("b");

  expect(trouble).toBeUndefined();
});
