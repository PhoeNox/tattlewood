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
const [name, exitCode] = process.argv.slice(2);
console.log(name + " begins");
setTimeout(() => {
  console.error(name + " ends");
  process.exitCode = Number(exitCode);
}, 500);
`;

let project;

beforeEach(async () => {
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "check-");
  project = await mkdtemp(prefix);
  const partFile = join(project, "part.cjs");
  await writeFile(partFile, part);
});

afterEach(async () => {
  await rm(project, { recursive: true });
});

async function runCheck(exitCodes) {
  const scripts = {
    typecheck: `node part.cjs typecheck ${exitCodes.typecheck}`,
    "lint:eslint": `node part.cjs eslint ${exitCodes.eslint}`,
    "lint:stylelint": `node part.cjs stylelint ${exitCodes.stylelint}`,
    "lint:knip": `node part.cjs knip ${exitCodes.knip}`,
    test: `node part.cjs test ${exitCodes.test}`,
  };
  const manifest = JSON.stringify({ scripts });
  const manifestFile = join(project, "package.json");
  await writeFile(manifestFile, manifest);
  return spawnSync(process.execPath, [check], { cwd: project, encoding: "utf8" });
}

test("the check passes when all parts pass", async () => {
  const exitCodes = { typecheck: 0, eslint: 0, stylelint: 0, knip: 0, test: 0 };

  const { status, stdout } = await runCheck(exitCodes);

  expect(status).toBe(0);
  expect(stdout).not.toContain("Failed");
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
    const unmixed = new RegExp(`^${part} ${verdict} ==\n[^]*${lines}`);
    const unmixedSection = expect.stringMatching(unmixed);
    expect(sections).toContainEqual(unmixedSection);
  }
  expect(stdout).toContain("Failed: lint:eslint, lint:knip");
});
