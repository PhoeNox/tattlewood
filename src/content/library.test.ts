// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { BrowserStorage } from "../browserStorage";
import { Library } from "./library";
import { readRulebook } from "./rulebook";
import islandRulebook from "./testing/islandRulebook.yaml?raw";

function emptyStorage() {
  return new BrowserStorage(() => {
    throw new Error("Only the memory is used");
  });
}

function openLibrary(storage: BrowserStorage, shipped: string[] = []) {
  return new Library("rulebook", readRulebook, shipped, storage);
}

const names = (library: ReturnType<typeof openLibrary>) =>
  library.entries().map(({ content, imported }) => [content.name, imported]);

const named = (name: string) => islandRulebook.replace(/name:\n.*\n.*\n/, `name: ${name}\n`);

test("an imported file stays available until it is removed", async () => {
  const storage = emptyStorage();
  const file = new Blob([named("First")]);
  await openLibrary(storage).import(file);

  const later = openLibrary(storage);
  expect(names(later)).toEqual([["First", true]]);
  later.remove("island-rules");

  expect(names(openLibrary(storage))).toEqual([]);
});

test("an imported file takes the place of a shipped one with its id", async () => {
  const other = named("Other").replace("id: island-rules", "id: other-rules");
  const library = openLibrary(emptyStorage(), [named("Shipped"), other]);
  const file = new Blob([named("Adapted")]);

  await library.import(file);
  expect(names(library)).toEqual([["Other", false], ["Adapted", true]]);

  library.remove("island-rules");
  expect(names(library)).toEqual([["Shipped", false], ["Other", false]]);
});

test("a faulty or too large file leaves the earlier one untouched", async () => {
  const library = openLibrary(emptyStorage());
  const good = new Blob([named("Good")]);
  const faulty = new Blob([named("Faulty").replace("startsWith: night\n", "")]);
  const tooLarge = new Blob([named("Large"), "#".repeat(256 * 1024)]);
  await library.import(good);

  expect(await library.import(faulty)).toMatchObject({ accepted: false });
  expect(await library.import(tooLarge)).toEqual({
    accepted: false,
    errors: [{
      line: 1,
      message: {
        de: "Die Datei ist zu groß. Erlaubt sind 256 KB.",
        en: "The file is too large. The limit is 256 KB.",
      },
    }],
  });
  expect(names(library)).toEqual([["Good", true]]);
});

test("a file the browser cannot read is an error", async () => {
  const file = new Blob(["x"]);
  file.arrayBuffer = () => Promise.reject(new DOMException("gone", "NotReadableError"));

  expect(await openLibrary(emptyStorage()).import(file)).toMatchObject({
    errors: [{ message: { en: "The browser could not read the file." } }],
  });
});

test("a file in another encoding than UTF-8 is an error", async () => {
  const latin1 = Uint8Array.from(named("Äpfel"), (character) => character.charCodeAt(0));

  expect(await openLibrary(emptyStorage()).import(new Blob([latin1]))).toMatchObject({
    errors: [{ message: { en: expect.stringContaining("not saved as UTF-8") as unknown } }],
  });
});
