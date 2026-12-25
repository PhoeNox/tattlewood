# Tattlewood

A browser-based virtual table for social deduction games, played peer-to-peer without a server.
One person opens a Room as the Moderator, sends the Invitation to the others and runs the game; the games are imported as files, none ships with it.
The language is in [GLOSSARY.md](GLOSSARY.md), the founding decisions are in [docs/adr](docs/adr).

## Development

Needs Node.js 24.15 or later.

```sh
npm install       # also sets up the git hook that checks commits
npm run dev       # local dev server
npm run check     # all checks, side by side: types, ESLint and stylelint, tests
npm run build     # static build into dist/
npm run preview   # serve the build locally
```

`npm run typecheck`, `npm run lint` and `npm test` run the checks one by one.

The git hook runs `npm run check` when a commit is made and refuses the commit if it fails.
A commit whose subject starts with `fixup! ` is made without the check.

`npm run check:layout` is run by hand after a change to the table or to the overlay of a Private Talk.
It opens both in headless Chromium.
The table is shown with 1 to 20 Seats, in two window sizes, without a drawer and with one open at either side.
The Moderator's page is shown from before the game, with and without Players waiting for a Seat, through night, day, Nomination and Vote to a winner; a Player's page is shown by night, during and after a Vote and in a Private Talk.
The check says where something covers something else, is cut off, cannot be clicked or is hard to read.
On the Moderator's page by day and during a Vote, and on a Player's page by night and during a Vote, it also opens the menu at each picture and the tip at each disc; the other pages have the same at the Seats.
The overlay is shown at many window sizes and with 1 to 12 people; the check says where something is cut off, cannot be reached or stands in a wrong row.
It needs a program named `chromium` and takes about three minutes.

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
