# Store the current state, with a History beside it

The current state of a game is authoritative and is saved continuously in the browser of the Moderator.
A History for looking things up is kept beside it, above all who nominated whom and who voted for it.
There is no undo: the Moderator changes the current state by hand.

## Considered Options

- **Deriving the state from a log of events**: rejected, because Tattlewood computes nothing from the past and offers no undo, so the log would add complexity without a use.

## Consequences

- Changing the state does not rewrite the History, so the two may differ.
- Closed votes are the exception: they are part of the state and the History shows them from there, so a vote the Moderator corrects reads corrected in the History too.
- Whether a dead Player has used up their Last Vote is read from the closed votes, so correcting a vote gives it back or takes it away.
