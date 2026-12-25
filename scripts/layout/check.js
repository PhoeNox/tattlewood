// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { createServer } from "vite";
import { openChromium } from "./chromium.js";
import { report } from "./report.js";

const rootUrl = new URL("../..", import.meta.url);
const root = fileURLToPath(rootUrl);
const pageFolder = "/scripts/layout";

const tabsPerPage = 2;
const windows = [
  { width: 1920, height: 1080, scale: 1 },
  { width: 1920, height: 600, scale: 1 },
  { width: 1366, height: 768, scale: 1 },
  { width: 1280, height: 720, scale: 1 },
  { width: 1000, height: 900, scale: 1 },
  { width: 1024, height: 768, scale: 1 },
  // 1366x768 enlarged to 150%
  { width: 911, height: 512, scale: 1.5 },
];
const scales = [...new Set(windows.map(({ scale }) => scale))];
const peopleCounts = Array.from({ length: 12 }, (_, index) => index + 1);
const overlaySizes = [{ isSmall: false }, { isSmall: true }];

// The table gets what the tabs and drawers leave, which is fractional once the browser zooms.
const tableAreas = [500.3, 760, 1040.7].flatMap((height) =>
  Array.from({ length: 126 }, (_, index) => ({ width: 300 + index * 6.37, height })));
const sweeps = scales.map((scale) => ({
  window: { width: 1920, height: 1080, scale }, tableAreas,
}));

const talkJobs = [...windows.map((window) => ({ window })), ...sweeps].flatMap((job) =>
  peopleCounts.flatMap((people) => overlaySizes.map(({ isSmall }) => {
    const size = isSmall ? "small" : "large";
    const subject = `${people === 1 ? "1 person" : `${people} people`}, ${size} overlay`;
    return { ...job, page: "talkPage.ts", subject, people, isSmall };
  })));

const tableWindows = [
  { width: 1280, height: 720, scale: 1 },
  { width: 1920, height: 1080, scale: 1 },
];
const seatCounts = Array.from({ length: 20 }, (_, index) => index + 1);
const viewers = [
  "moderator", "moderator without Markers", "moderator by night", "moderator by day",
  "moderator entering a nomination",
  "moderator before the vote", "moderator while the pointer runs",
  "moderator after ending the pointer", "moderator after the vote",
  "moderator before dealing", "moderator before showing the Roles",
  "moderator with Players waiting before a game",
  "moderator with Players waiting before dealing",
  "moderator with Players waiting before showing the Roles",
  "moderator during the vote with a winner", "moderator after ending the pointer with a winner",
  "moderator entering a nomination with a winner",
  "player", "player without notes", "player who nominated across the table",
  "player who nominated and is in a Private Talk", "player after the vote", "player by night",
];
const tableJobs = tableWindows.flatMap((window) => seatCounts.flatMap((seatCount) =>
  viewers.flatMap((viewer) => [undefined, "left", "right"].map((drawer) => {
    const seats = seatCount === 1 ? "1 Seat" : `${seatCount} Seats`;
    const open = drawer === undefined ? "no drawer" : `${drawer} drawer`;
    const subject = `${seats}, page of the ${viewer}, ${open}`;
    return { window, page: "tablePage.ts", subject, seatCount, viewer, drawer };
  }))));

const jobs = [...talkJobs, ...tableJobs];

/** A Vite server of its own, which stops with the check. */
async function serve(cacheDir) {
  const vite = await createServer({
    root,
    cacheDir,
    configFile: false,
    logLevel: "error",
    plugins: [svelte({ configFile: false })],
    optimizeDeps: { entries: [`.${pageFolder}/*Page.ts`] },
    // Its own HTTP server would end this process at SIGTERM before Chromium has stopped.
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const server = createHttpServer(vite.middlewares);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    address: `http://127.0.0.1:${server.address().port}`,
    async [Symbol.asyncDispose]() {
      server.close();
      await vite.close();
    },
  };
}

async function openCheckPage(chromium, address, page) {
  const tab = await chromium.openTab(`${address}${pageFolder}/page.html`);
  return async (job) => {
    await tab.resize(job.window);
    const argument = JSON.stringify(job);
    const findings = await tab.evaluate(
      `import("${pageFolder}/${page}").then(({ check }) => check(${argument}))`,
    );
    return { ...job, findings };
  };
}

/** The jobs of one page. */
async function checkJobs(jobs, chromium, address, page) {
  const upcoming = jobs.values();
  const results = [];
  const tabs = Array.from({ length: tabsPerPage }, async () => {
    const checkJob = await openCheckPage(chromium, address, page);
    for (const job of upcoming) {
      const result = await checkJob(job);
      results.push(result);
    }
  });
  await Promise.all(tabs);
  return results;
}

async function checkAll(folder, signal) {
  await using open = new AsyncDisposableStack();
  const browsers = [];
  for (const scale of scales) {
    const browserFolder = join(folder, `chromium-${scale}`);
    mkdirSync(browserFolder);
    const chromium = await openChromium(browserFolder, scale, signal);
    open.use(chromium);
    browsers.push({ scale, chromium });
  }
  const cacheDir = join(folder, "vite");
  const server = await serve(cacheDir);
  open.use(server);

  const runs = browsers.flatMap(({ scale, chromium }) => {
    const jobsAtScale = jobs.filter(({ window }) => window.scale === scale);
    const byPage = Map.groupBy(jobsAtScale, ({ page }) => page);
    return [...byPage].map(([page, ofPage]) =>
      checkJobs(ofPage, chromium, server.address, page));
  });
  const results = await Promise.all(runs);
  return results.flat();
}

const temporaryFolder = tmpdir();
const prefix = join(temporaryFolder, "layout-check-");
const folder = mkdtempSync(prefix);
// Only now does Vite write no more, which it goes on doing for a while after it is closed.
process.on("exit", () => rmSync(folder, { recursive: true }));

const interruption = new AbortController();
for (const name of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(name, () => interruption.abort());
}

try {
  const begin = performance.now();
  const results = await checkAll(folder, interruption.signal);
  const { layouts, faulty, lines } = report(results);
  const seconds = Math.round((performance.now() - begin) / 1000);
  lines.forEach((line) => console.log(line));
  console.log(`${layouts} layouts checked in ${seconds} s, ${faulty} with faults`);
  if (faulty > 0) process.exitCode = 1;
} catch (error) {
  const isChromiumMissing = error.code === "ENOENT" && error.syscall === "spawn chromium";
  if (interruption.signal.aborted) {
    process.exitCode = 130;
  } else if (isChromiumMissing) {
    console.error("The layout check needs Chromium, as a program named chromium in the PATH.");
    process.exitCode = 1;
  } else {
    throw error;
  }
}
