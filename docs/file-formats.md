# Writing a Rulebook and a Role Set

Every game at the table comes from two files that you write in a text editor:

- A **Rulebook** holds the rules of the whole game: Teams, Role Types, how many Roles of each Role Type a game needs, and how votes work.
- A **Role Set** holds the Roles with their texts, and the Night Order.
  It can also be [a mere list of Roles](#a-list-of-roles) that the Rulebook brings.

The Moderator imports both and chooses them separately.
A Role Set works with every Rulebook that defines the Role Types and Teams it uses, so several Role Sets can share one Rulebook.

Both files are [YAML](https://yaml.org), at most 256 KB large.
If a file contains errors, Tattlewood lists them with their line numbers and imports nothing from it.

## A Rulebook

```yaml
formatVersion: 1
id: orchard-rules
name: Orchard rules
startsWith: day

teams:
  - id: growers
    name: Growers
  - id: pickers
    name: Secret Pickers

roleTypes:
  - id: honest
    name: Honest
    defaultTeam: growers
  - id: sly
    name: Sly
    defaultTeam: pickers

roleCounts:
  - players: 5
    perRoleType: { honest: 4, sly: 1 }
  - players: 6
    perRoleType: { honest: 4, sly: 2 }

voting:
  order: allAtOnce
  needed: moreThanHalf
  deadVotes: none
  nominationsPerDay:
    asNominator: 1
    asNominee: 1
```

Every key shown here is required; nothing has a default value.
The Rulebook can also bring [Roles of its own](#a-list-of-roles) and say [how the Chats are set](#chats).

| Key | Meaning |
| --- | --- |
| `formatVersion` | Version of this file format, always `1` |
| `id` | Name by which other files and Tattlewood know the Rulebook |
| `name` | Name shown to people |
| `startsWith` | First phase of the game: `day` or `night` |
| `teams` | The Teams |
| `roleTypes` | The Role Types; a dealt Role brings the `defaultTeam` of its Role Type |
| `roleCounts` | For each number of `players`, how many Roles of every Role Type are suggested, `0` included |
| `voting.order` | `inTurn`: one after the other around the circle; `allAtOnce`: everybody at the same time |
| `voting.needed` | Votes needed: `atLeastHalf` or `moreThanHalf` of the living, or `none` for no minimum |
| `voting.deadVotes` | Votes of the dead: `none`, `onePerDeath`, `onePerGame` or `unlimited`; the two in the middle differ for a Player who returns to life and dies again |
| `voting.nominationsPerDay` | How often a Player may nominate (`asNominator`) and be nominated (`asNominee`) per day; only displayed, never enforced |

## Chats

At the table people can also write to each other: all of them in the Public Chat, each Player with the Moderator in a Moderator Chat, and two Players in a Player Chat.
A Rulebook can say how these Chats are set, in the optional block `chats`:

```yaml
chats:
  public: byDay
  moderator: always
  players: { between: neighbours, open: always, readBy: moderatorToo, noticedBy: everyone }
```

Choosing the game sets the Chats this way, and the Moderator can change each setting at any time.
A block needs every key shown here.
A Rulebook without the block gets the defaults.

| Key | Meaning | Default |
| --- | --- | --- |
| `chats.public` | The Public Chat: `none`, `byDay` or `always` | `byDay` |
| `chats.moderator` | The Moderator Chats: `none` or `always` | `always` |
| `chats.players.between` | To whom a Player may write: `nobody`, `neighbours` for the Players of the two adjacent Seats, alive or dead, or `everyone` | `everyone` |
| `chats.players.open` | When Player Chats are open: `byDay` or `always` | `byDay` |
| `chats.players.readBy` | Who reads Player Chats: `theTwo` or `moderatorToo` | `moderatorToo` |
| `chats.players.noticedBy` | Who sees an Envelope fly from Seat to Seat when a Player writes to another: `nobody` or `everyone` | `nobody` |

A Chat that is open `byDay` is closed at night; once a winner is entered, it is day again.

## A Role Set

```yaml
formatVersion: 1
id: the-missing-apples
name:
  de: Die verschwundenen Äpfel
  en: The Missing Apples
recommendedRulebook: orchard-rules

roles:
  - id: ladder-holder
    name: { de: Leiterhalter, en: Ladder Holder }
    roleType: honest
    ability:
      de: "Wähle jede Nacht eine Person: Du erfährst, ob sie wach war."
      en: "Each night, choose a person: you learn whether they were awake."
    markers:
      - { de: Beobachtet, en: Watched }
  - id: daydreamer
    name: { de: Tagträumer, en: Daydreamer }
    roleType: honest
    ability:
      de: Du hältst dich für den Leiterhalter.
      en: You believe you are the Ladder Holder.
    hint:
      de: Zeige diesem Platz den Leiterhalter als Rolle.
      en: Show this Seat the Ladder Holder as its Role.
  - id: apple-thief
    name: { de: Apfeldieb, en: Apple Thief }
    roleType: sly
    ability:
      de: "Wähle jede Nacht eine Person: Sie scheidet aus."
      en: "Each night, choose a person: they are out of the game."

firstNight:
  - wakes: { team: pickers }
    hint:
      de: Sie sehen einander.
      en: They see each other.

laterNights:
  - wakes: { role: apple-thief }
    hint:
      de: Wählt eine Person.
      en: Chooses a person.
  - wakes: { role: ladder-holder }
    hint:
      de: Wählt eine Person und erhält ein Ja oder Nein.
      en: Chooses a person and gets a yes or no.
  - hint:
      de: Warte einen Augenblick, bevor du den Tag beginnst.
      en: Wait a moment before you begin the day.
```

| Key | Meaning |
| --- | --- |
| `formatVersion`, `id`, `name` | As in a Rulebook |
| `recommendedRulebook` | Optional: `id` of the Rulebook that is preselected with this Role Set |
| `roles` | The Roles |
| `roles.roleType` | `id` of a Role Type of the Rulebook |
| `roles.ability` | What the Role can do, as a text for the Player |
| `roles.markers` | Optional: names of the Markers this Role needs |
| `roles.hint` | Optional: a hint that only the Moderator sees |
| `firstNight`, `laterNights` | The Night Order; write `[]` for a night without entries |
| `wakes` | Optional: whom to wake, either `{ role: … }` with a Role of this file, `{ roleType: … }` with a Role Type or `{ team: … }` with a Team of the Rulebook; what counts is the Role and the Team a Player believes in |
| `hint` | What the Moderator does at this point of the Night Order |

## A list of Roles

If many Role Sets share the same Roles, the Rulebook can bring them once.
It then has the optional keys `roles`, `firstNight` and `laterNights`, written as in a Role Set:

```yaml
roles:
  - id: ladder-holder
    name: { de: Leiterhalter, en: Ladder Holder }
    roleType: honest
    ability:
      de: "Wähle jede Nacht eine Person: Du erfährst, ob sie wach war."
      en: "Each night, choose a person: you learn whether they were awake."
  - id: apple-thief
    name: { de: Apfeldieb, en: Apple Thief }
    roleType: sly
    ability:
      de: "Wähle jede Nacht eine Person: Sie scheidet aus."
      en: "Each night, choose a person: they are out of the game."

firstNight:
  - wakes: { roleType: sly }
    hint:
      de: Sie sehen einander.
      en: They see each other.

laterNights:
  - wakes: { role: apple-thief }
    hint:
      de: Wählt eine Person.
      en: Chooses a person.
```

A Role Set for it only names the ids of its Roles, as a JSON list:

```json
[
  { "id": "_meta", "name": "A Quiet Harvest", "recommendedRulebook": "orchard-rules" },
  "ladder-holder",
  "apple-thief"
]
```

- The entry with the id `_meta` is optional, and so are its `name` and `recommendedRulebook`.
  Without a name, the list is called like its file.
- The name also serves as the id, so a list replaces an earlier one with the same name.
- `{ "id": "apple-thief" }` means the same as `"apple-thief"`.
- The Night Order is that of the Rulebook, without the entries that wake a Role missing from the list.
  An order given as `firstNight` or `otherNight` in `_meta` is not used; the import says so.
- Every other key in `_meta` is ignored.
- Roles described in the list itself are not supported.
- If the Rulebook lacks a Role of the list, Tattlewood names it, and the two cannot be played together.

A Role Set with Roles of its own never uses those of the Rulebook.

## Which Rulebook is preselected

1. The recommended one, if it has been imported.
2. Otherwise one that defines everything the Role Set uses, preferably the one chosen before.
3. Otherwise the one chosen before.

The Moderator can always choose another.

## Ids

An `id` consists of letters, digits, hyphens and underscores.
Within one file, every Team, Role Type and Role needs an `id` of its own.

An imported file replaces an earlier one with the same `id`.
To keep both, for example when you adapt a copy of a Rulebook, give the copy another `id`.

## Texts

A text is either plain, or written once per language:

```yaml
name: The Missing Apples
```

```yaml
name:
  de: Die verschwundenen Äpfel
  en: The Missing Apples
```

The languages are `de` and `en`.
If one is missing, people who chose it see the other one.

Texts are shown exactly as written; HTML and other markup have no effect.

A text needs quotation marks if it contains a colon followed by a space, starts with a special character such as `*`, `!` or `@`, or is a number.
YAML anchors with `&` and references with `*` are not supported.
