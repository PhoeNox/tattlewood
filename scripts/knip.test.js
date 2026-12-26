// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { findPackageJSON } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";

const configUrl = new URL("../knip.config.js", import.meta.url);
const config = fileURLToPath(configUrl);
const knipPackage = findPackageJSON("knip", import.meta.url);
const knipPackageUrl = pathToFileURL(knipPackage);
const knipUrl = new URL("bin/knip.js", knipPackageUrl);
const knip = fileURLToPath(knipUrl);

const component = `<script module lang="ts">
  export const forgotten = 1;
</script>

<script lang="ts">
  import type { Side } from "./side";

  let { side }: { side: Side } = $props();
</script>

<p>{side}</p>
`;

const manifest = { name: "sample", type: "module", dependencies: { svelte: "*" } };

const entry = `import { mount } from "svelte";
import Drawer from "./Drawer.svelte";

mount(Drawer, { target: document.body });
`;

const files = {
  "package.json": JSON.stringify(manifest),
  "index.ts": entry,
  "Drawer.svelte": component,
  "side.ts": `export type Side = "left" | "right";\n`,
};

let project;

beforeEach(async () => {
  const temporaryFolder = tmpdir();
  const prefix = join(temporaryFolder, "unused-");
  project = await mkdtemp(prefix);
  for (const [name, content] of Object.entries(files)) {
    const file = join(project, name);
    await writeFile(file, content);
  }
});

afterEach(async () => {
  await rm(project, { recursive: true });
});

test("a dead export of a component is reported, and what a component imports is used", () => {
  const options = [knip, "--config", config, "--reporter", "json"];

  const { status, stdout } = spawnSync(process.execPath, options, {
    cwd: project,
    encoding: "utf8",
  });

  expect(status).toBe(1);
  const { issues } = JSON.parse(stdout);
  const found = issues.map(({ file, exports, types }) => ({ file, exports, types }));
  const forgotten = expect.objectContaining({ name: "forgotten", line: 2 });
  expect(found).toEqual([{ file: "Drawer.svelte", exports: [forgotten], types: [] }]);
});
