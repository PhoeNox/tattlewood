// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawn } from "node:child_process";
import { once } from "node:events";

/**
 * Starts a headless Chromium that keeps its files in this folder. It is driven by the DevTools
 * Protocol over pipes, so it needs no port and quits when this process does.
 */
export async function openChromium(folder) {
  const flags = [
    "--headless", "--remote-debugging-pipe", `--user-data-dir=${folder}/profile`,
    "--no-first-run", "--disable-background-networking", "--force-prefers-reduced-motion",
  ];
  // The crash reporter writes to the configuration folder, whatever the profile is. TMPDIR is
  // relative, because the path of a socket that Chromium creates there must not pass
  // 107 characters.
  const env = { ...process.env, TMPDIR: ".", XDG_CONFIG_HOME: folder };
  const stdio = ["ignore", "ignore", "pipe", "pipe", "pipe"];
  const browser = spawn("chromium", flags, { cwd: folder, env, stdio });
  await once(browser, "spawn");
  const [, , complaints, commands, answers] = browser.stdio;

  const waiting = new Map();
  let lastId = 0;
  let unread = "";
  let complaint = "";
  let stoppedBecause;
  complaints.setEncoding("utf8").on("data", (chunk) => (complaint += chunk));
  answers.setEncoding("utf8").on("data", (chunk) => {
    const messages = (unread + chunk).split("\0");
    unread = messages.pop();
    messages.forEach(settle);
  });
  // A browser that has stopped is told of when it closes.
  commands.on("error", () => {});
  const closed = new Promise((resolve) => browser.on("close", resolve));
  void closed.then(() => {
    stoppedBecause = new Error(`Chromium has stopped.\n${complaint}`);
    waiting.forEach(({ reject }) => reject(stoppedBecause));
  });

  function settle(message) {
    const { id, result, error } = JSON.parse(message);
    const call = waiting.get(id);
    waiting.delete(id);
    if (error === undefined) {
      call?.resolve(result);
    } else {
      const refusal = new Error(error.message);
      call?.reject(refusal);
    }
  }

  return {
    send(method, params, sessionId) {
      if (stoppedBecause !== undefined) return Promise.reject(stoppedBecause);
      lastId += 1;
      const message = JSON.stringify({ id: lastId, method, params, sessionId });
      commands.write(`${message}\0`);
      return new Promise((resolve, reject) => waiting.set(lastId, { resolve, reject }));
    },
    async [Symbol.asyncDispose]() {
      browser.kill();
      await closed;
    },
  };
}
