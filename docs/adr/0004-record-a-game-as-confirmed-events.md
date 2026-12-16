# Record a game as confirmed events

The authoritative record of a game is the Protokoll, the sequence of events the Spielleitung has confirmed; the current state is derived from it.
An event states a fact, such as a death and its cause, and never an instruction to compute something.
Abilities that ask about the past, undo and restoring a closed tab all rest on this one record.

## Considered Options

- **Current state only**: simpler, but every question about the past needs its own remembered value, and undo needs a separate mechanism.
- **A record of instructions to recompute**: smaller events, but a new version of Tattlewood could compute a different outcome and change a running game.
