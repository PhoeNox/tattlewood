# Tattlewood

A browser-based virtual table for social deduction games, played peer-to-peer without a server.
One person opens a Room as the Moderator, sends the Invitation to the others and runs the game; the games are imported as files, none ships with it.
The language is in [GLOSSARY.md](GLOSSARY.md), the founding decisions are in [docs/adr](docs/adr).

## Development

Needs Node.js 24.15 or later.

```sh
npm install       # also sets up the git hook that checks commits
npm run dev       # local dev server
npm run check     # all checks, side by side: types, ESLint, stylelint, knip, tests
npm run build     # static build into dist/
npm run preview   # serve the build locally
```

`npm run typecheck`, `npm run lint` and `npm test` run the checks one by one.
Among the lint checks, [knip](https://knip.dev) fails on an export, file or dependency that nothing uses any more.

The check shows how long each part took.
When it takes more than 100 seconds, its last line warns of that and names the slowest part, without failing the check.
The git hook runs `npm run check` when a commit is made and refuses the commit if it fails.
A commit whose subject starts with `fixup! ` is made without the check.

`npm run scene -- player-vote 1280x720 12` takes a picture of a Player during a Vote in a window of 1280x720, with 12 Seats instead of 8, and prints the path of the image.
The scenes are `moderator` and `player`, each `-day`, `-night`, `-hands`, `-vote` and `-timer`.
With `-hands` everyone has a hand raised to speak, in a Nomination whose Vote has not started.
With `-timer` a Timer runs by day, with a long message.
This needs [Chromium](https://www.chromium.org), as a program named `chromium` in the PATH.
The command only shows the page and checks nothing.

CI runs the checks and the build for `main` and for pull requests.
The page is deployed to GitHub Pages only by starting the workflow "Deploy to GitHub Pages" by hand.

### Rulebooks and Role Sets

[docs/file-formats.md](docs/file-formats.md) explains how to write both files.
Its examples are read by a test.
The files in `src/content/testing/` exist only for tests.

### Texts

Each screen region has its texts in a file of its own next to its component, such as `src/ui/start/startScreenTexts.ts`.
Every text is written there in all languages; a missing one is a type error.

## License

Copyright (C) 2026 Thomas Eggerling

Tattlewood is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
See [LICENSE](LICENSE).

The fonts Grenze and Alegreya Sans in `src/ui/fonts/` are released under the SIL Open Font License 1.1, which ships with the page as `licenses/fonts.txt`.

Licensing follows the [REUSE](https://reuse.software) specification: each file carries its copyright and license in its header or in [REUSE.toml](REUSE.toml), and the license texts are in [LICENSES/](LICENSES/).

SPDX-License-Identifier: GPL-3.0-or-later
