# Record a game as confirmed events

The authoritative record of a game is the Game Log, the sequence of events the Moderator has confirmed; the current state is derived from it.
An event states a fact, such as a death and its cause, and never an instruction to compute something.
Abilities that ask about the past, undo and restoring a closed tab all rest on this one record.

## Considered Options

- **Current state only**: simpler, but every question about the past needs its own remembered value, and undo needs a separate mechanism.
- **A record of instructions to recompute**: smaller events, but a new version of Tattlewood could compute a different outcome and change a running game.
- **Replacing a past event and recomputing what followed**: rejected, because what the Players have since seen and done cannot be recomputed.

## Consequences

- A mistake noticed late is put right by a Correction, a new event that changes the current state; everything that happened in between stands.
- An Ability that later asks about the mistaken event still finds it in the Game Log, so the Moderator has to override that Proposal.
