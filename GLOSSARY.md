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
The rules that hold for a whole game whatever its Roles, such as phases, voting, execution and winning.
Many Role Sets can share one Rulebook.
_Avoid_: Ruleset, Game mode, Base game

**Role Set**:
A collection of Roles, including their texts, that a group plays with under a Rulebook.
It is either shipped with Tattlewood or imported by the Moderator.
_Avoid_: Script, Edition, Scenario

**Role**:
The hidden identity a Player holds during a game, with the Abilities it grants.
_Avoid_: Character, Class, Card

**Ability**:
One thing a Role can do or cause, composed of Building Blocks and triggered independently of the Role's other Abilities.
_Avoid_: Power, Skill, Special

**Building Block**:
A generic, game-neutral piece of game mechanics from which Abilities are composed.
_Avoid_: Special, Plugin, Primitive

**Team**:
The side a Player wins or loses with, which can change independently of their Role.
_Avoid_: Faction, Alignment, Party

### Running game

**Proposal**:
An outcome Tattlewood has computed and the Moderator has yet to confirm or override.
_Avoid_: Result, Decision

**Game Log**:
The sequence of events in a game that the Moderator has confirmed.
_Avoid_: History, Protocol, Journal

**Correction**:
An event by which the Moderator changes the current state by hand, leaving earlier events as they are.
_Avoid_: Edit, Override, Fix

**Marker**:
A named note the Moderator or Tattlewood attaches to a Player as a reminder of something in effect.
_Avoid_: Token, Reminder, Status

**Suppressed**:
Said of an Ability that appears to work as usual to the Player but has no real effect and may yield false information.
_Avoid_: Disabled, Blocked, Inactive

### Identity

**True Role**:
The Role a Player actually holds.
_Avoid_: Real role, Actual role

**Believed Role**:
The Role a Player has been told they hold, which may differ from their True Role.
_Avoid_: Fake role, Shown role

**Appearance**:
The Role or Team a Player counts as in one particular check, decided anew for every check.
_Avoid_: Registration, Disguise
