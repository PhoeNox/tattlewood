// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { expect, test } from "vitest";

const rootUrl = new URL("..", import.meta.url);
const root = fileURLToPath(rootUrl);

const long = "word ".repeat(20);

async function overlongLines(lines) {
  const eslint = new ESLint({ cwd: root });
  const code = lines.join("\n");
  const [result] = await eslint.lintText(code, { filePath: "scripts/sample.test.js" });
  // code that does not parse would have no overlong line
  expect(result.fatalErrorCount).toBe(0);
  const overlong = result.messages.filter(({ ruleId }) => ruleId === "@stylistic/max-len");
  return overlong.map(({ line }) => line);
}

test("code and comments may have 100 columns and no more", async () => {
  const lines = [
    `// ${"x".repeat(97)}`,
    `// ${"x".repeat(98)}`,
    `const sum = ${"first + ".repeat(12)}last;`,
    `open(seat, "${long}");`,
    `test("a", () => { return ${"first + ".repeat(12)}last; });`,
    `open(seat)("a", ${"first + ".repeat(12)}last);`,
  ];

  const reported = await overlongLines(lines);

  expect(reported).toEqual([2, 3, 4, 5, 6]);
});

test("texts, import messages and titles of tests may be longer", async () => {
  const lines = [
    "const texts = {",
    `  de: "${long}",`,
    "};",
    "const messages = [",
    `  \`\${at}: ${long}\`,`,
    "];",
    `test("${long}", () => {`,
    "});",
    `test("${long}", { timeout: 1 }, async () => {`,
    "});",
    `test.each(tables)("${long}", ({`,
    "  seat,",
    "}) => {});",
    "test.each([",
    "  seat,",
    `])("${long}", (shown) => {`,
    "});",
    "test.each(tables)(",
    `  "${long}",`,
    "  () => {},",
    ");",
  ];

  const reported = await overlongLines(lines);

  expect(reported).toEqual([]);
});
