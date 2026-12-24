# Send Player Chats directly, with a copy to the Moderator only if set

The messages of a Player Chat go over the direct connection that the two Players have for Cameras and voices (ADR 0005), and only their two browsers keep them.
If the Moderator is set to read Player Chats, the browser of the sender also sends them a copy.
The Public Chat and the Moderator Chats go through the browser of the Moderator, which keeps them, like everything else in the game (ADR 0002).

So a Player Chat that the Moderator is not to read never reaches their browser, and Player Chats go on while the Moderator is offline.

## Considered Options

- **All Chats through the Moderator's browser**: one way for everything, which also reaches Players who are offline or lack a direct connection.
  Rejected, because the Moderator's browser would then hold every Player Chat, and Tattlewood could only hide what the Moderator is not to read.
- **Player Chats through the Moderator's browser, encrypted end to end**: keeps them from the Moderator as well, but needs keys and their exchange, and stops while the Moderator is offline.

## Consequences

- Two Players without a direct connection cannot write to each other; there is no other way as a replacement, as with Cameras and voices.
- A Player cannot be written to by another Player while they are offline.
- That the Moderator reads along depends on the browser of the sender: a changed one can leave out the copy.
- The Moderator learns that two Players write to each other only from a copy, or from the notice the sender's browser sends if everyone is to see it.
- A Player who changes the browser loses their Player Chats.
