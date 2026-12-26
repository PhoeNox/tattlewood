// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { mkdtempSync, rmSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { parseArguments } from "./scene/arguments.js";
import { openChromium } from "./scene/chromium.js";

const rootUrl = new URL("..", import.meta.url);
const root = fileURLToPath(rootUrl);
// Resolved rather than written out, so that knip sees that the module is used.
const pageUrl = import.meta.resolve("./scene/page.ts");
const pageModule = pageUrl.slice(rootUrl.href.length);

/** With a cache of its own, so that a dev server running meanwhile keeps its dependencies. */
async function serve(cacheDir) {
  const server = await createServer({
    root,
    cacheDir,
    logLevel: "error",
    optimizeDeps: { entries: [pageModule] },
    server: { host: "127.0.0.1", port: 0, hmr: false, ws: false, watch: null },
  });
  await server.listen();
  return {
    address: server.resolvedUrls.local[0],
    [Symbol.asyncDispose]: () => server.close(),
  };
}

async function takePicture(folder, shown, { width, height }) {
  await using resources = new AsyncDisposableStack();
  const cacheDir = join(folder, "vite");
  const server = await serve(cacheDir);
  resources.use(server);
  const chromium = await openChromium(folder);
  resources.use(chromium);

  const { targetId } = await chromium.send("Target.createTarget", { url: "about:blank" });
  const attachment = { targetId, flatten: true };
  const { sessionId } = await chromium.send("Target.attachToTarget", attachment);
  const send = (method, params) => chromium.send(method, params, sessionId);
  const metrics = { width, height, deviceScaleFactor: 1, mobile: false };
  await send("Emulation.setDeviceMetricsOverride", metrics);
  await send("Page.navigate", { url: `${server.address}scripts/scene/page.html` });
  const argument = JSON.stringify(shown);
  const expression = `import("/${pageModule}").then(({ show }) => show(${argument}))`;
  const evaluation = { expression, awaitPromise: true };
  const { exceptionDetails } = await send("Runtime.evaluate", evaluation);
  if (exceptionDetails !== undefined) {
    throw new Error(exceptionDetails.exception.description);
  }
  const { data } = await send("Page.captureScreenshot");
  return Buffer.from(data, "base64");
}

async function run(args) {
  const { scene, shown, size } = parseArguments(args);
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "scene-");
  const folder = mkdtempSync(prefix);
  const work = mkdtempSync(`${folder}/work-`);
  // Only now does Vite write no more, which it goes on doing for a while after it is closed.
  process.on("exit", () => rmSync(work, { recursive: true, force: true }));

  const picture = await takePicture(work, shown, size);
  const path = join(folder, `${scene}-${size.width}x${size.height}-${shown.seatCount}.png`);
  await writeFile(path, picture);
  console.log(path);
}

try {
  const args = process.argv.slice(2);
  await run(args);
} catch (error) {
  const isChromiumMissing = error.code === "ENOENT" && error.syscall === "spawn chromium";
  console.error(isChromiumMissing
    ? "A picture needs Chromium, as a program named chromium in the PATH."
    : error.message);
  process.exitCode = 1;
}
