# Peer-to-peer with the Spielleitung as host

Tattlewood is published as a static page without a backend of its own, so that nobody has to run a server.
The Spieler connect directly to the browser of the Spielleitung, which holds the true game state and sends each Spieler only what they may know.

## Considered Options

- **Self-hosted server**: survives a closed tab more easily, but every group needs someone to operate it.
- **Separate host and Spielleitung**: would let a Spieler host the Raum, but the host must not see the secrets, which requires an encrypted relay and encrypted snapshots.
  The Spielleitung knows every secret anyway, so merging the two removes the problem.

## Consequences

- The game pauses while the Spielleitung is offline.
- The game state lives only in the browser of the Spielleitung: it survives a closed tab, but a running game cannot move to another device.
- Peers find each other through third-party signalling infrastructure.
- Spieler behind strict firewalls cannot join without a TURN relay.
  The project runs none; the Spielleitung can enter their own.
- The Spielleitung and the Spieler can see each other's IP addresses.
