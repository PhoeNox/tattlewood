# Peer-to-peer with the Moderator as host

Tattlewood is published as a static page without a backend of its own, so that nobody has to run a server.
The Players connect directly to the browser of the Moderator, which holds the true game state and sends each Player only what they may know.

## Considered Options

- **Self-hosted server**: survives a closed tab more easily, but every group needs someone to operate it.
- **Separate host and Moderator**: would let a Player host the Room, but the host must not see the secrets, which requires an encrypted relay and encrypted snapshots.
  The Moderator knows every secret anyway, so merging the two removes the problem.

## Consequences

- The game pauses while the Moderator is offline.
- The game state lives only in the browser of the Moderator: it survives a closed tab, but a running game cannot move to another device.
- Peers find each other through public Nostr relays, which carry only encrypted connection messages; game data flows directly between the browsers.
  If all relays fail, nobody can join, because exchanging connection codes by hand is impractical for a whole group.
- One Invitation serves every Player for the whole game.
  It holds a secret that encrypts the connection messages and the public key of the Moderator, so that nobody who knows the Invitation can pose as the Moderator.
  The Moderator admits each new Player to a Seat, so that a forwarded Invitation does not expose a Role; a known browser returns to its Seat unasked.
- Players behind strict firewalls cannot join without a TURN relay.
  The project runs none; the Moderator can enter their own.
- The Moderator and the Players can see each other's IP addresses.
  Cameras and voices extend this to the Players among themselves (ADR 0005).
