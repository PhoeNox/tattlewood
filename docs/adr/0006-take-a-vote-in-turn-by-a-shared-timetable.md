# Take a vote in turn by a shared timetable

In a Vote taken in turn, Players decide up to the last moment, and the Pointer may need less than a second from Seat to Seat.
The Moderator's browser therefore announces the whole timetable once, before a countdown, and every browser works out from it on its own where the Pointer is and when it locks each Seat.
For this, each Player's browser measures how far its clock is from the Moderator's.
The Moderator's browser still decides what counts, and accepts a hand until 250 ms after its Seat is locked, because a click made in time needs a moment to arrive.

## Considered Options

- **The Moderator's browser announces each step**: simplest, but the Pointer runs late by each Player's delay, and a click made just in time is lost on a slow connection.
- **The Moderator's browser waits at each Seat until that Player's browser reports its final hand**: loses no click within the limit, but the pace stutters by a round trip at every Seat, which shows at less than a second.
- **Players' browsers add the time to each click, and the Moderator's browser corrects the vote afterwards**: could overturn a vote after the next Player has already reacted to it.

## Consequences

- A hand can still change for up to 250 ms after the Pointer has reached its Seat, and the next Player has that much less time to react.
- A click that arrives later still is lost, and the hand goes back on that Player's screen.
- A Player with a changed page gains at most those 250 ms.
- Whether a hand came in time depends on the clock and not on a timer, so a browser that slows down the Moderator's hidden tab changes no vote.
- The timetable does not wait for anyone: the vote is aborted when the Moderator reloads the page, and goes on without a Player who loses the connection.
