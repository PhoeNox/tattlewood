# Tattlewood

A browser-based virtual table for social deduction games, played by people in different places.
It knows no particular game: every game comes from a Rulebook and a Role Set.

## Language

### People and table

**Moderator**:
The person who runs a game, knows every secret and has the final say on every outcome.
Their browser holds the Room.
_Avoid_: Host, Storyteller, Narrator, Game master

**Player**:
A person seated in a Room who holds a Role and knows only what the Moderator reveals to them.
_Avoid_: Client, Peer, Participant

**Room**:
The shared table one Moderator opens and the Players join.
_Avoid_: Lobby, Session, Server

**Seat**:
A place in the circle of a Room that keeps its Role, its Markers and whether it is alive, even when its Player leaves or the Moderator gives it to someone else.
The circle is the order in which the Seats follow each other clockwise; on the screen they stand in an ellipse around the middle of the table.
A new game, which also begins when the Moderator chooses a Rulebook and a Role Set, keeps only the Seat and the name of its Player.
_Avoid_: Slot, Position, Chair

**Occupant**:
The Player on a Seat until the Moderator gives it to someone else or deletes it.
A new game or an absence does not change who it is, but each hand-over makes a new one, even if the same person returns.
What was meant for one Occupant never reaches or counts for the next.
The exception is a hand that is already raised in a running Vote or that the Moderator has set: it stays with the Seat and counts under the name of the next one.
_Avoid_: Holder, Owner, Successor

**Invitation**:
The link the Moderator shares to let Players join the Room.
_Avoid_: Invite code, Room code

**Camera**:
The live picture of a Player or the Moderator that the others in the Room see, if that person has turned it on.
_Avoid_: Webcam, Video, Stream

**Presence**:
The Moderator or a seated Player taking part in Cameras and voices with one open page.
A Seat has at most one, that of the page opened last; reloading the page begins a new one.
_Avoid_: Participant, Peer, Connection

**Private Talk**:
A conversation of some Players, of the Moderator with Players, or of one person still waiting in it, that nobody else in the Room hears or sees.
Whoever is in it is away from the table and hears only the Private Talk; nobody is in more than one.
By day everyone sees who talks with whom; by night only the Moderator can hold one, and nobody outside learns of it.
It ends with the Phase, and by night also when the Moderator leaves it, a winner is entered or a new game begins.
_Avoid_: Chat, Whisper, Breakout, Call

**Talk Request**:
The question of one person to another whether they want to talk in private, which only the two learn of; it lapses soon if it is not accepted.
Once it is accepted, the two are in one Private Talk: in the one that either of them is in already, or in a new one.
_Avoid_: Invitation (the link to the Room), Call, Knock

**Recall**:
The Moderator's request by day that everyone come back to the table, which all see for a moment, also those who are at it.
It forces nobody: whoever does not follow it stays in the Private Talk.
It ends a running Timer.
_Avoid_: Callback, Summons, End of talks

**Hand**:
What a Player or the Moderator raises, by day or by night, to show everyone that they want to speak; the order in which the hands went up is seen as well, but binds nobody.
Only its owner lowers it, except that it goes down by itself when they enter a Private Talk, when a Vote starts, when the Seat gets another Occupant and when a new game begins.
In a running Vote a raised hand is the vote of a Seat instead, and nobody can ask to speak by it; once the Vote ends, all hands are down.
_Avoid_: Request to speak, Signal, Talk Request (asks for a Private Talk)

**Chat**:
Written messages between people of a Room, either a Public Chat, a Moderator Chat or a Player Chat.
_Avoid_: Private Talk (spoken), Channel, Conversation

**Public Chat**:
The one Chat that the Moderator and everyone with a Seat read and write.
_Avoid_: Group chat, Table chat, Global chat

**Moderator Chat**:
The Chat of one Player with the Moderator, which no other Player learns of.
_Avoid_: Support chat, Private chat

**Player Chat**:
The Chat of exactly two Players.
The settings of the game say who may have one with whom, whether the Moderator reads it as well, and whether everyone sees that the two are writing.
_Avoid_: Private chat, Direct message, Whisper

**Envelope**:
The sign at the table that one Player has just written to another in a Player Chat, without what was written; it exists only if the settings of the game allow it.
_Avoid_: Notification, Letter

**Neighbour**:
The Player of the next Seat in the circle on either side, whether alive or dead.
_Avoid_: Adjacent player, Living neighbour

### Game content

**Rulebook**:
The rules that hold for a whole game whatever its Roles, such as phases, voting, Teams, Role Types and how many Roles of each Role Type a game needs.
Many Role Sets can share one Rulebook.
It may also bring Roles and a Night Order for them, from which Role Sets pick, and say how the Chats are set when a game begins.
_Avoid_: Ruleset, Game mode, Base game

**Role Set**:
The Roles that a group plays with under a Rulebook.
It either brings them itself, with their texts, or only names Roles of the Rulebook.
It fits every Rulebook that defines its Role Types, or the Roles it names.
The Moderator imports it.
_Avoid_: Script, Edition, Scenario

**Role**:
The hidden identity a Player holds during a game, with the Ability it grants.
_Avoid_: Character, Class, Card

**Ability**:
What a Role can do or cause, stated as a text that the Moderator and the Player follow.
_Avoid_: Power, Skill, Special

**Role Type**:
The category of a Role that a Rulebook counts when it says how many Roles a game needs; each Role Type has a default Team.
_Avoid_: Role class, Category, Kind

**Night Order**:
The sequence in which a Role Set, or the Rulebook it picks its Roles from, suggests waking Roles, one for the first night and one for all later nights; the Moderator may depart from it.
_Avoid_: Turn order, Wake list, Initiative

**Team**:
The side a Player wins or loses with, which can change independently of their Role.
_Avoid_: Faction, Alignment, Party

### Running game

**Stage**:
How far a Room has come with its game: none is chosen, one is being prepared, or one runs.
A game runs from the moment its Roles are shown.
_Avoid_: Status, Step

**Phase**:
One day or one night of a game; the two alternate, the Moderator switches between them, and the Rulebook says which comes first.
It counts only while the game runs.
_Avoid_: Round, Turn

**Nomination**:
The proposal of one Player, called by voice during the day and entered by the Moderator, to execute a Player; a Vote on it follows.
_Avoid_: Accusation, Charge, Motion

**Vote**:
The decision of the table on a Nomination by raised hands, taken in turn or all at once; also the raised hand of a single Seat in it, which the Moderator can give another weight.
A Hand raised before the Vote is no vote and goes down as it starts.
Taken all at once, a raised hand counts from the start; in turn, once the Pointer has reached the Seat.
_Avoid_: Ballot, Poll, Election

**Last Vote**:
The one vote that a dead Player still has and can use up, if the Rulebook gives the dead one per death or per game; it belongs to the Seat.
_Avoid_: Ghost vote, Dead vote, Vote token

**Pointer**:
What goes around the circle clockwise in a Vote taken in turn and locks the vote of each Seat it reaches.
It sets out from the nominated Seat, whose vote it locks last.
_Avoid_: Clock hand, Cursor, Timer

**Timer**:
The time the Moderator gives the table, which everyone sees run down, with a message if they add one, such as what follows when it is over.
A Room has at most one; it cannot be paused, runs on during a Nomination and a Vote, and ends early with the Phase, a new game, a Recall or when the Moderator stops it.
When it is over, everyone is told so for a moment, and nothing else happens by itself.
_Avoid_: Countdown (before the Pointer sets out), Pointer, Clock, Deadline

**History**:
The record of what happened in a game, above all nominations and votes, for the Moderator to look things up.
_Avoid_: Log, Protocol, Journal

**Pending Death**:
A death the Moderator has marked but not yet revealed, so that to the Players the Seat still counts as alive.
_Avoid_: Preview, Night kill, Hidden death

**Snapshot**:
A one-time copy of what the Moderator sees of the table, with every Role, Team and Marker, shown to one Player.
_Avoid_: Screenshot, Export, Reveal

**Marker**:
A named note the Moderator attaches to a Seat as a reminder of something in effect.
_Avoid_: Token, Reminder, Status

**Guess**:
A Role that a Player privately notes for another Player; nobody else ever sees it, not even the Moderator.
It is forgotten when a new game begins, also by choosing a Rulebook and a Role Set.
_Avoid_: Suspicion, Claim, Note

**Bluff**:
A Role that a Player privately notes at their own Seat because they pretend to hold it; like a Guess, nobody else ever sees it, not even the Moderator.
It is forgotten when a new game begins, also by choosing a Rulebook and a Role Set.
_Avoid_: Claim, Fake role, Cover

**Short Note**:
A few words of their own that a Player privately puts at a Seat, such as what was claimed there; like a Guess, nobody else ever sees them, not even the Moderator.
It is forgotten when a new game begins, also by choosing a Rulebook and a Role Set.
_Avoid_: Marker, Comment, Memo

### Identity

**True Role**:
The Role a Player actually holds.
_Avoid_: Real role, Actual role

**Believed Role**:
The Role a Player has been told they hold, which may differ from their True Role.
_Avoid_: Fake role, Shown role
