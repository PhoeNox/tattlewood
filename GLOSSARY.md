# Tattlewood

A browser-based virtual table for social deduction games, played by people in different places.
It knows no particular game: every game comes from a Rollen-Set.

## Language

**Spielleitung**:
The person who runs a game, knows every secret and has the final say on every outcome.
Their browser holds the Raum.
_Avoid_: Host, Moderator, Storyteller, Erzähler

**Spieler**:
A person seated in a Raum who holds a Rolle and knows only what the Spielleitung reveals to them.
_Avoid_: Client, Peer, Teilnehmer

**Raum**:
The shared table one Spielleitung opens and the Spieler join.
_Avoid_: Lobby, Session, Server

**Rolle**:
The hidden identity a Spieler holds during a game, with the Bausteine that make up its ability.
_Avoid_: Charakter, Klasse, Karte

**Rollen-Set**:
A self-contained collection of Rollen, including their texts, that a group plays with.
It is either shipped with Tattlewood or imported by the Spielleitung.
_Avoid_: Script, Edition, Szenario

**Baustein**:
A generic, game-neutral piece of game mechanics from which the behaviour of a Rolle is composed.
_Avoid_: Special, Plugin, Fähigkeit

**Vorschlag**:
An outcome Tattlewood has computed and the Spielleitung has yet to confirm or override.
_Avoid_: Ergebnis, Entscheidung
