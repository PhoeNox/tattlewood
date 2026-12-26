// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawn } from "node:child_process";

const commands = {
  typecheck: "npm run typecheck",
  "lint:eslint": "npm run lint:eslint",
  "lint:stylelint": "npm run lint:stylelint",
  "lint:knip": "npm run lint:knip",
  // Fewer test workers, so that no test nears its time limit beside the other parts.
  test: "npm test -- --maxWorkers=50%",
};

// The parts write into pipes, so they have to be told that the output ends up in a terminal.
// Not against a wish about colours: Node warns when NO_COLOR and FORCE_COLOR are both set.
const hasColourWish = "NO_COLOR" in process.env || "FORCE_COLOR" in process.env;
const isColoured = process.stdout.isTTY && !hasColourWish;
const env = isColoured ? { ...process.env, FORCE_COLOR: "1" } : process.env;

function run([part, command]) {
  return new Promise((resolve) => {
    const child = spawn(command, { env, shell: true, stdio: ["ignore", "pipe", "pipe"] });
    const chunks = [];
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("close", (exitCode) => {
      const passed = exitCode === 0;
      const verdict = passed ? "passed" : "failed";
      const output = Buffer.concat(chunks);
      process.stdout.write(`\n== ${part} ${verdict} ==\n`);
      process.stdout.write(output);
      resolve({ part, passed });
    });
  });
}

const runs = Object.entries(commands).map(run);
const results = await Promise.all(runs);
const failedParts = results.filter(({ passed }) => !passed).map(({ part }) => part);

if (failedParts.length > 0) {
  const names = failedParts.join(", ");
  process.stdout.write(`\nFailed: ${names}\n`);
  process.exitCode = 1;
}
