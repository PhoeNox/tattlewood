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

### Game content

**Rulebook**:
The rules that hold for a whole game whatever its Roles, such as phases, voting, Teams, Role Types and how many Roles of each Role Type a game needs.
Many Role Sets can share one Rulebook.
_Avoid_: Ruleset, Game mode, Base game

**Role Set**:
A collection of Roles, including their texts, that a group plays with under a Rulebook.
It is either shipped with Tattlewood or imported by the Moderator.
_Avoid_: Script, Edition, Scenario

**Role**:
The hidden identity a Player holds during a game, with the Ability it grants.
_Avoid_: Character, Class, Card

**Ability**:
What a Role can do or cause, stated as a text that the Moderator and the Player follow.
_Avoid_: Power, Skill, Special

**Role Type**:
The category of a Role that a Rulebook counts when it says how many Roles a game needs; each Role Type belongs to a Team.
_Avoid_: Role class, Category, Kind

**Team**:
The side a Player wins or loses with, which can change independently of their Role.
_Avoid_: Faction, Alignment, Party

### Running game

**History**:
The record of what happened in a game, above all nominations and votes, for the Moderator to look things up.
_Avoid_: Log, Protocol, Journal

**Marker**:
A named note the Moderator attaches to a Player as a reminder of something in effect.
_Avoid_: Token, Reminder, Status

**Guess**:
A Role that a Player privately notes for another Player; nobody else ever sees it, not even the Moderator.
_Avoid_: Suspicion, Claim, Note

### Identity

**True Role**:
The Role a Player actually holds.
_Avoid_: Real role, Actual role

**Believed Role**:
The Role a Player has been told they hold, which may differ from their True Role.
_Avoid_: Fake role, Shown role
