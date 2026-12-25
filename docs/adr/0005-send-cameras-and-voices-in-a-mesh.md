# Send Cameras and voices in a mesh

Every Player and the Moderator send their Camera and voice directly to everyone else with a Seat and to the Moderator, so that talking at the table needs no server either (ADR 0002).
This is affordable because the pictures around the circle are sent small: 240 × 180 with up to 10 Seats, 160 × 120 with more.
In a large window the table shows them larger than they are sent, so from 11 Seats on they look slightly blurred; that is accepted, so that a full table stays usable on a slow connection.
By estimate, not by measurement, 20 Seats and the Moderator need at most about 2.5 Mbit/s in each direction per person.

A Private Talk uses the same direct connections: whoever is in it sends their Camera and voice only to the others in it.
Nobody outside can listen in, not even with a changed browser, because nothing is sent to them.
Two people in it whose direct connection broke stay apart for the rest of that talk, also once the connection is back, so that nobody returns unnoticed; a talk of only these two ends.
Its pictures are larger the fewer people are in it, up to 640 × 480 for at most four, which by estimate takes about 2.4 Mbit/s of upload per person, no more than a full table.

## Considered Options

- **Media server that forwards the streams**: each browser would send only once, but someone has to run and pay for the server.
- **The Moderator's browser forwards everything**: needs fewer connections, but puts the load of the whole table on one home connection.

## Consequences

- The Players can see each other's IP addresses, not only the Moderator's.
- 20 Seats and the Moderator make 210 direct connections, and some may fail behind strict firewalls.
  A failed one is shown at the Seat but not replaced, so those two people neither see nor hear each other.
- Larger pictures cost every browser as many times more as there are people at the table.
