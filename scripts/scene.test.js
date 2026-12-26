// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawnSync } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";

const sceneUrl = new URL("scene.js", import.meta.url);
const scene = fileURLToPath(sceneUrl);

// Speaks the DevTools Protocol as far as the command does, so that no test needs a browser. Its
// picture is the text "picture", and its page fails if it is told to.
const standIn = `#!/usr/bin/env node
const { createReadStream, writeFileSync, writeSync } = require("node:fs");

writeFileSync(__dirname + "/pid", String(process.pid));
const results = {
  "Target.createTarget": { targetId: "tab" },
  "Target.attachToTarget": { sessionId: "session" },
  "Runtime.evaluate": process.env.PAGE_FAILS
    ? { exceptionDetails: { exception: { description: "The page has failed" } } }
    : {},
  "Page.captureScreenshot": { data: Buffer.from("picture").toString("base64") },
};
let unread = "";
createReadStream(null, { fd: 3, encoding: "utf8" }).on("data", (chunk) => {
  const messages = (unread + chunk).split("\\0");
  unread = messages.pop();
  for (const message of messages) {
    const { id, method } = JSON.parse(message);
    writeSync(4, JSON.stringify({ id, result: results[method] ?? {} }) + "\\0");
  }
});
`;

let folder;

beforeEach(async () => {
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "stand-in-");
  folder = await mkdtemp(prefix);
  const chromium = join(folder, "chromium");
  await writeFile(chromium, standIn);
  await chmod(chromium, 0o755);
});

afterEach(async () => {
  await rm(folder, { recursive: true });
});

/** A command whose server or browser does not stop is killed and so has no status. */
function runScene(args, variables) {
  const path = `${folder}${delimiter}${process.env.PATH}`;
  const env = { ...process.env, ...variables, PATH: path, TMPDIR: folder };
  const options = { env, encoding: "utf8", timeout: 14_000 };
  return spawnSync(process.execPath, [scene, ...args], options);
}

test("a scene yields a picture, whose path is printed", async () => {
  const { status, stdout } = runScene(["player-vote", "1280x720", "5"]);

  expect(status).toBe(0);
  const path = stdout.trim();
  expect(path).toMatch(/player-vote-1280x720-5\.png$/);
  const picture = await readFile(path, "utf8");
  expect(picture).toBe("picture");
});

test("after an error in the page the command ends, and the browser is stopped", async () => {
  const { status, stderr } = runScene(["player-day", "1280x720"], { PAGE_FAILS: "yes" });

  expect(status).toBe(1);
  expect(stderr).toContain("The page has failed");
  const pidFile = join(folder, "pid");
  const pid = await readFile(pidFile, "utf8");
  const browser = Number(pid);
  expect(() => process.kill(browser, 0)).toThrow("ESRCH");
});
