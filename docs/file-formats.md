# Writing a Rulebook and a Role Set

Every game at the table comes from two files that you write in a text editor:

- A **Rulebook** holds the rules of the whole game: Teams, Role Types, how many Roles of each Role Type a game needs, and how votes work.
- A **Role Set** holds the Roles with their texts, and the Night Order.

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

Every key is required; nothing has a default value.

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
| `wakes` | Optional: whom to wake, either `{ role: … }` with a Role of this file or `{ team: … }` with a Team of the Rulebook |
| `hint` | What the Moderator does at this point of the Night Order |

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
