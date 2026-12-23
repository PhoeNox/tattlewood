# Ship no third-party game content

Game mechanics are generally free to use, but the names, ability texts, artwork and look of commercial social deduction games may be protected, and their publishers may object to competing tools.
Even the common name of a kind of game can be a registered trademark.
Tattlewood therefore ships only generic tools, without any Rulebook or Role Set.
Groups import the Rulebook and the Role Set of their game privately.

## Considered Options

- **Importer that knows a commercial game**: rejected, because it ties the project to that game.
  A Role Set may however be a plain JSON list of Role ids, a form that such games use too: Tattlewood knows none of the ids, and the group's own Rulebook has to bring the Roles behind them.
- **Public gallery of user-made Role Sets**: rejected, because it makes the project a distributor with moderation and takedown duties.
- **Separate download of a commercial game's Role Set**: rejected, because it only moves the risk.
- **Shipping widespread free games under their common names**: rejected, because the names can be trademarks, although a group then has to bring its own files before it can play.

## Consequences

- The boundary covers the whole repository: code, tests, screenshots, documentation, issues and commit messages name neither commercial games nor their Roles.
- An invented Rulebook and Role Set, which exist only for the tests, exercise the features.
- The project neither links to nor advertises third-party Role Sets.
- The trademark registers in the EU and Germany have to be checked for the name Tattlewood before publication.
