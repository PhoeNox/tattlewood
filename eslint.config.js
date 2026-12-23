// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

const pathIntoTalk = /(\.\.|src)\/talk($|\/)/.source;
const talkIsOffLimits = "src/talk builds on src/media, so src/media must not import from it.";

export default defineConfig(
  globalIgnores(["dist/", ".claude/", ".scratch/"]),
  js.configs.recommended,
  {
    files: ["scripts/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.ts", "**/*.svelte"],
    extends: [ts.configs.recommendedTypeChecked],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".svelte"],
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  svelte.configs.recommended,
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  {
    files: ["src/media/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: pathIntoTalk, message: talkIsOffLimits }] },
      ],
      // The rule above does not see import() calls and types.
      "no-restricted-syntax": [
        "error",
        {
          selector: `:matches(ImportExpression, TSImportType)[source.value=/${pathIntoTalk}/]`,
          message: talkIsOffLimits,
        },
      ],
    },
  },
);
