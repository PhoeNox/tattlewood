// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { droppingKeyRepeats } from "./clickGuards";

test.each([
  { key: "Tab", tag: "button", purpose: "goes on moving the focus" },
  { key: "Enter", tag: "textarea", purpose: "goes on breaking lines" },
])("a held $key on a $tag $purpose", ({ key, tag }) => {
  const element = document.createElement(tag);
  element.addEventListener("keydown", droppingKeyRepeats);
  const repeat = new KeyboardEvent("keydown", { key, repeat: true, cancelable: true });

  element.dispatchEvent(repeat);

  expect(repeat.defaultPrevented).toBe(false);
});
