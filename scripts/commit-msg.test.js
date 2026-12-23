// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";

const hooksUrl = new URL("../.githooks", import.meta.url);
const hooks = fileURLToPath(hooksUrl);

// Inside a hook, git points GIT_ variables at the repository that is being committed to.
const variables = Object.entries(process.env);
const ownVariables = variables.filter(([name]) => !name.startsWith("GIT_"));
const env = {
  ...Object.fromEntries(ownVariables),
  // Whoever runs the test may have git sign every commit, say.
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: "1",
};

let repository;
let runsFile;

function git(args, input) {
  return spawnSync("git", args, { cwd: repository, encoding: "utf8", env, input });
}

function commit(message) {
  return git(["commit", "--allow-empty", "--file", "-"], message);
}

beforeEach(async () => {
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "commit-msg-");
  repository = await mkdtemp(prefix);
  runsFile = join(repository, "runs.log");
  git(["init"]);
  git(["config", "user.name", "Test"]);
  git(["config", "user.email", "test@example.org"]);
  git(["config", "core.hooksPath", hooks]);
  // Stands in for the real check: fails, and writes a line each time it runs.
  const scripts = { check: "echo run >> runs.log && exit 1" };
  const manifest = JSON.stringify({ scripts });
  const manifestFile = join(repository, "package.json");
  await writeFile(manifestFile, manifest);
});

afterEach(async () => {
  await rm(repository, { recursive: true });
});

test("a fixup! commit is made without the check", () => {
  const { status } = commit("fixup! Add the list\n");

  expect(status).toBe(0);
  const checked = existsSync(runsFile);
  expect(checked).toBe(false);
});

test("any other commit is checked once and refused when the check fails", async () => {
  const { status } = commit("Add the list\n\nfixup! counts in the subject only\n");

  expect(status).not.toBe(0);
  const runs = await readFile(runsFile, "utf8");
  expect(runs).toBe("run\n");
});
