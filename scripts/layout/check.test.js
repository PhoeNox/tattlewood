// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

test("the layout check says so when there is no Chromium", () => {
  const checkUrl = new URL("check.js", import.meta.url);
  const check = fileURLToPath(checkUrl);
  // Nothing else: variables such as NO_COLOR can make Node add warnings of its own.
  const env = { PATH: "" };

  const { status, stderr } = spawnSync(process.execPath, [check], { env, encoding: "utf8" });

  expect(status).toBe(1);
  expect(stderr).toBe("The layout check needs Chromium, as a program named chromium in the PATH.\n");
});
