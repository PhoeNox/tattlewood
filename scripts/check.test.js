// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";

const checkUrl = new URL("check.js", import.meta.url);
const check = fileURLToPath(checkUrl);

// Pauses between its two lines, so that parts running side by side print in turn.
const part = `
const [name, exitCode, pause] = process.argv.slice(2);
console.log(name + " begins");
setTimeout(() => {
  console.error(name + " ends");
  process.exitCode = Number(exitCode);
}, Number(pause));
`;

// Makes half a second count as 100 seconds, so that no test has to wait that long.
const fastClock = `
const realNow = performance.now.bind(performance);
performance.now = () => realNow() * 200;
`;

let project;

beforeEach(async () => {
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "check-");
  project = await mkdtemp(prefix);
  const partFile = join(project, "part.cjs");
  await writeFile(partFile, part);
  const fastClockFile = join(project, "fastClock.cjs");
  await writeFile(fastClockFile, fastClock);
});

afterEach(async () => {
  await rm(project, { recursive: true });
});

async function runCheck(exitCodes, options = {}) {
  const { nodeOptions = [], pause = 500, stylelintPause = pause } = options;
  const scripts = {
    typecheck: `node part.cjs typecheck ${exitCodes.typecheck} ${pause}`,
    "lint:eslint": `node part.cjs eslint ${exitCodes.eslint} ${pause}`,
    "lint:stylelint": `node part.cjs stylelint ${exitCodes.stylelint} ${stylelintPause}`,
    "lint:knip": `node part.cjs knip ${exitCodes.knip} ${pause}`,
    test: `node part.cjs test ${exitCodes.test} ${pause}`,
  };
  const manifest = JSON.stringify({ scripts });
  const manifestFile = join(project, "package.json");
  await writeFile(manifestFile, manifest);
  const nodeArguments = [...nodeOptions, check];
  return spawnSync(process.execPath, nodeArguments, { cwd: project, encoding: "utf8" });
}

const onFastClock = ["--require", "./fastClock.cjs"];

test("a check over 100 seconds passes, but its last line warns and names the slowest part", async () => {
  const exitCodes = { typecheck: 0, eslint: 0, stylelint: 0, knip: 0, test: 0 };

  const options = { nodeOptions: onFastClock, pause: 0, stylelintPause: 1000 };
  const { status, stdout } = await runCheck(exitCodes, options);

  expect(status).toBe(0);
  const lastLine = stdout.trimEnd().split("\n").at(-1);
  const [, duration] = stdout.match(/== lint:stylelint passed in (\d+) s ==/);
  expect(lastLine).toBe(`Slow: over 100 s. Slowest part: lint:stylelint (${duration} s)`);
});

test("a failing part fails the check, which runs all parts and keeps their output apart", async () => {
  const exitCodes = { typecheck: 0, eslint: 1, stylelint: 0, knip: 1, test: 0 };

  const { status, stdout } = await runCheck(exitCodes);

  expect(status).toBe(1);
  const sections = stdout.split("\n== ");
  const parts = [
    { part: "typecheck", name: "typecheck", verdict: "passed" },
    { part: "lint:eslint", name: "eslint", verdict: "failed" },
    { part: "lint:stylelint", name: "stylelint", verdict: "passed" },
    { part: "lint:knip", name: "knip", verdict: "failed" },
    { part: "test", name: "test", verdict: "passed" },
  ];
  for (const { part, name, verdict } of parts) {
    const lines = `${name} begins\n${name} ends\n`;
    const unmixed = new RegExp(`^${part} ${verdict} in \\d+ s ==\n[^]*${lines}`);
    const unmixedSection = expect.stringMatching(unmixed);
    expect(sections).toContainEqual(unmixedSection);
  }
  // and no warning behind that line
  expect(stdout).toMatch(/\nFailed: lint:eslint, lint:knip\n$/);
});
