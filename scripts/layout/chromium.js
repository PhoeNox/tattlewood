// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawn } from "node:child_process";
import { once } from "node:events";
import { join } from "node:path";
import { connectDevTools } from "./devTools.js";

/**
 * Starts a headless Chromium of its own, which keeps all its files in this folder and stops at the
 * signal. It is driven by the DevTools Protocol over pipes, so it needs no port and cannot outlive
 * this process.
 *
 * The scale is that of the whole browser: one emulated for a tab leaves the layout as it is.
 */
export async function openChromium(folder, scale, signal) {
  const profile = join(folder, "profile");
  const flags = [
    "--headless", "--remote-debugging-pipe", `--user-data-dir=${profile}`, "--no-first-run",
    "--disable-background-networking", "--force-prefers-reduced-motion",
    `--force-device-scale-factor=${scale}`,
  ];
  // The crash reporter writes there, whatever the profile is; with the profile below it, the cache
  // would end up in the home folder.
  const configuration = join(folder, "configuration");
  // Relative, because the path of a socket that it creates there must not pass 107 characters.
  const env = { ...process.env, TMPDIR: ".", XDG_CONFIG_HOME: configuration };
  const stdio = ["ignore", "ignore", "pipe", "pipe", "pipe"];
  const browser = spawn("chromium", flags, { cwd: folder, env, signal, stdio });
  const [, , complaints, commands, answers] = browser.stdio;
  const closed = new Promise((resolve) => browser.on("close", resolve));
  await once(browser, "spawn");

  const devTools = connectDevTools(commands, answers);
  let complaint = "";
  complaints.setEncoding("utf8").on("data", (chunk) => (complaint += chunk));
  // Told by "close" as well, which comes in any case.
  browser.on("error", () => {});
  browser.on("close", () => {
    const reason = new Error(`Chromium has stopped.\n${complaint}`);
    devTools.close(reason);
  });

  return {
    openTab: devTools.openTab,
    async [Symbol.asyncDispose]() {
      browser.kill();
      await closed;
    },
  };
}
