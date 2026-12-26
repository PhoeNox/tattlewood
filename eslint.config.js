// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

/** Keeps the files of one folder in src from importing others there. */
function keepingOut(folder, foldersOffLimits, reason) {
  const path = String.raw`(\.\.|src)\/(${foldersOffLimits.join("|")})($|\/)`;
  const message = `src/${folder} must not import from ${reason}`;
  return {
    files: [`src/${folder}/**`],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: path, message }] }],
      // The rule above does not see import() calls and types.
      "no-restricted-syntax": [
        "error",
        { selector: `:matches(ImportExpression, TSImportType)[source.value=/${path}/]`, message },
      ],
    },
  };
}

// Titles of tests and texts, such as those of the interface and of import messages, may be longer.
const text = /("(\\.|[^"\\])*"|`(\\.|[^`\\])*`)/.source;
// A title may stand with the usual opening of its test behind it, but with no other code.
const testCall = /((describe|test|it)(\.\w+)?(\(.*\))?|\].*\))/.source;
const testOptions = /(, (\w+|\{[^{}]*\}))?/.source;
const functionOpening = /(async )?(\([^()]*\) => \{|\(\{?)/.source;
const testTitleLine = `^\\s*${testCall}\\(${text}${testOptions}, ${functionOpening}$`;
const textLine = `^\\s*((de|en): )?${text}[,;]?$`;

export default defineConfig(
  globalIgnores(["dist/", ".claude/", ".scratch/"]),
  js.configs.recommended,
  {
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/max-len": [
        "error",
        { code: 100, ignorePattern: `${testTitleLine}|${textLine}` },
      ],
    },
  },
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
  keepingOut(
    "media", ["talk", "chat", "session"],
    "src/talk and src/session, which build on it, nor from src/chat, because it carries texts "
    + "without knowing what they are.",
  ),
  keepingOut("connection", ["session"], "src/session, which builds on it."),
);
