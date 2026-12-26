// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vitest/config";

const uiTests = "src/ui/**/*.test.ts";
const nestedWorktrees = new URL(".claude/worktrees/**", import.meta.url).pathname;

export default defineConfig({
  base: "./",
  plugins: [svelte({ configFile: false })],
  build: { license: { fileName: "licenses/dependencies.md" } },
  optimizeDeps: { entries: ["index.html"] },
  server: { watch: { ignored: [nestedWorktrees] } },
  test: {
    // Walks through a screen and tests that start processes take seconds while the other checks
    // run beside them.
    testTimeout: 15_000,
    projects: [
      {
        extends: true,
        test: {
          name: "core",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.js"],
          exclude: [uiTests],
        },
      },
      {
        extends: true,
        plugins: [svelteTesting({ autoCleanup: false })],
        test: {
          name: "ui",
          environment: "jsdom",
          include: [uiTests],
          restoreMocks: true,
          setupFiles: ["src/ui/testSetup.ts"],
        },
      },
    ],
  },
});
