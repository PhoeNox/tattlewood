// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { parse } from "svelte/compiler";

// Knip's own handling of Svelte keeps the imports of a component only and so misses its exports,
// and Svelte's compiler drops the types. Knip gets the scripts as written, everything around them
// blanked, so that it reports the lines and columns of the file.
// What stands only in the markup is therefore not seen: an import() there, and members of an enum
// or of an `import * as` that are read there. So look there before deleting what knip reports.
function scriptsOf(source) {
  const { module, instance } = parse(source, { modern: true });
  let scripts = source.replace(/[^\n]/g, " ");
  for (const script of [module, instance].filter(Boolean)) {
    const { start, end } = script.content;
    const code = source.slice(start, end);
    scripts = scripts.slice(0, start) + code + scripts.slice(end);
  }
  return scripts;
}

export default {
  compilers: { svelte: scriptsOf },
  // Installed on the machine; only the pictures of the scenes need it.
  ignoreBinaries: ["chromium"],
  treatConfigHintsAsErrors: true,
};
