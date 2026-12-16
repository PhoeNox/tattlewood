# Assist the Moderator instead of computing the game

Tattlewood is a table with tools for the Moderator, not a rules engine.
The Moderator wakes Players, gives information and decides deaths and the winner; Tattlewood shows the table, remembers what happened and counts votes.
A Role Set is therefore plain data without code: an Ability is a text that people read, not a mechanic that Tattlewood carries out.

## Considered Options

- **Engine that computes outcomes for the Moderator to confirm**: rejected, because it needs a model of every mechanic, while the Moderator makes these decisions anyway.
- **Script code in a Role Set**: rejected, because without computed outcomes there is nothing for it to do, and foreign code in the browser is a risk.

## Consequences

- A Role with a novel mechanic is playable without a new version of Tattlewood.
- Tattlewood does not guard against mistakes such as waking a dead Player.
- Counting votes is automatic, but the Moderator can change every vote and every total afterwards.
