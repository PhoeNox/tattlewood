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

**Marker**:
A named note the Spielleitung or Tattlewood attaches to a Spieler as a reminder of something in effect.
_Avoid_: Token, Reminder, Status

**Protokoll**:
The sequence of events in a game that the Spielleitung has confirmed.
_Avoid_: Log, Historie, Verlauf

**Team**:
The side a Spieler wins or loses with, which can change independently of their Rolle.
_Avoid_: Fraktion, Gesinnung, Partei

**Wahre Rolle**:
The Rolle a Spieler actually holds.
_Avoid_: Echte Rolle

**Geglaubte Rolle**:
The Rolle a Spieler has been told they hold, which may differ from their Wahre Rolle.
_Avoid_: Scheinrolle, Angezeigte Rolle

**Erscheinung**:
The Rolle or Team a Spieler counts as in one particular check, decided anew for every check.
_Avoid_: Registrierung, Tarnung
