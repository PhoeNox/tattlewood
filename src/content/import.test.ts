// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import guide from "../../docs/file-formats.md?raw";
import { missingNames } from "./missingNames";
import { completeRoleSet, readRoleSet, type RoleSet } from "./roleSet";
import { readRulebook } from "./rulebook";
import { contentOf } from "./testing/contentOf";
import islandRoleSet from "./testing/islandRoleSet.yaml?raw";
import { islandRulebookWithRoles } from "./testing/islandContent";
import islandRulebook from "./testing/islandRulebook.yaml?raw";
import type { ReadResult } from "./yamlFile";

function errorsOf(result: ReadResult<unknown>) {
  if (result.accepted) throw new Error("The file was accepted");
  return result.errors.map(({ line, message }) => `${line}: ${message.en}`);
}

function lineOf(yaml: string, part: string) {
  return yaml.slice(0, yaml.indexOf(part)).split("\n").length;
}

test("a Rulebook is read with all its values", () => {
  const rulebook = contentOf(readRulebook(islandRulebook));

  expect(rulebook).toMatchObject({
    id: "island-rules",
    name: { de: "Inselregeln", en: "Island rules" },
    startsWith: "night",
    voting: {
      order: "inTurn",
      needed: "atLeastHalf",
      deadVotes: "onePerGame",
      nominationsPerDay: { asNominator: 1, asNominee: 1 },
    },
  });
  expect(rulebook.roleTypes[2]).toEqual({
    id: "accomplice",
    name: { de: "Komplize", en: "Accomplice" },
    defaultTeam: "wreckers",
  });
  expect(rulebook.roleCounts[1]).toEqual({
    players: 6,
    perRoleType: { resident: 3, oddity: 1, accomplice: 1, ringleader: 1 },
  });
});

const chatsBlock = `
chats:
  public: always
  moderator: none
  players: { between: neighbours, open: always, readBy: theTwo, noticedBy: everyone }
`;

test("a Rulebook can say how the Chats are set", () => {
  const rulebook = contentOf(readRulebook(islandRulebook + chatsBlock));

  expect(rulebook.chats).toEqual({
    public: "always",
    moderator: "none",
    players: { between: "neighbours", open: "always", readBy: "theTwo", noticedBy: "everyone" },
  });
});

test("a Rulebook that says nothing about the Chats gets the default settings", () => {
  const rulebook = contentOf(readRulebook(islandRulebook));

  expect(rulebook.chats).toEqual({
    public: "byDay",
    moderator: "always",
    players: { between: "everyone", open: "byDay", readBy: "moderatorToo", noticedBy: "nobody" },
  });
});

test("every value of the chats block has to be written out and known", () => {
  const yaml = islandRulebook + chatsBlock
    .replace("public: always", "public: on")
    .replace("  moderator: none\n", "")
    .replace("open: always, ", "");

  expect(errorsOf(readRulebook(yaml))).toEqual([
    `${lineOf(yaml, "public: on")}: “moderator” is missing.`,
    `${lineOf(yaml, "public: on")}: Expected one of: none, byDay, always.`,
    `${lineOf(yaml, "between:")}: “open” is missing.`,
  ]);
});

test("a Role Set is read with its Roles and its Night Order", () => {
  const roleSet = contentOf(readRoleSet(islandRoleSet, "file")) as RoleSet;

  expect(roleSet.recommendedRulebook).toBe("island-rules");
  expect(roleSet.roles.find((role) => role.id === "muddled-cooper")).toEqual({
    id: "muddled-cooper",
    name: { de: "Verwirrter Küfer", en: "Muddled Cooper" },
    roleType: "oddity",
    ability: {
      de: "Du hältst dich für eine andere Rolle, und deine Fähigkeit wirkt nicht.",
      en: "You believe you hold another Role, and your Ability has no effect.",
    },
    hint: {
      de: "Bevor du die Rollen zeigst, gib diesem Platz eine andere geglaubte Rolle vom Typ Bewohner.",
      en: "Before showing the Roles, give this Seat another Believed Role of the Role Type Resident.",
    },
    markers: [{ de: "Verwirrt", en: "Muddled" }],
  });
  expect(roleSet.roles.find((role) => role.id === "kelp-farmer")?.markers).toEqual([]);
  expect(roleSet.firstNight.map((entry) => entry.wakes)).toEqual([
    { team: "wreckers" },
    { role: "tide-reader" },
    undefined,
  ]);
  expect(roleSet.laterNights).toHaveLength(3);
});

test("the examples in the guide are accepted and fit each other", () => {
  const [rulebookExample = "", chats = "", roleSetExample = "", ownRoles = "", listExample = ""] =
    [...guide.matchAll(/```(?:yaml|json)\n(.*?)```/gs)].map((match) => match[1]);

  const rulebook = contentOf(readRulebook(rulebookExample + chats + ownRoles));
  const roleSet = contentOf(readRoleSet(roleSetExample, "file"));
  const roleList = contentOf(readRoleSet(listExample, "file"));

  expect(missingNames(roleSet, rulebook)).toEqual([]);
  expect(missingNames(roleList, rulebook)).toEqual([]);
});

const faultyRulebook = `formatVersion: 1
id: faulty rules
name: { de: Fehlerhaft, fr: Fautif }
startsWith: noon
teams:
  - { id: reds, name: Reds }
  - { id: reds, name: More Reds }
roleTypes:
  - id: worker
    name: 7
    defaultTeam: blues
  - id: boss
    name: " "
    defaultTeam: reds
    colour: red
roleCounts:
  - players: 5
    perRoleType: { worker: 4, jester: 1 }
  - players: 5
    perRoleType: { worker: 1.5, boss: -1 }
voting:
  order: inTurn
  order: allAtOnce
  needed:
  nominationsPerDay: 1
`;

test("all errors of a Rulebook appear at once with their lines", () => {
  expect(errorsOf(readRulebook(faultyRulebook))).toEqual([
    "2: “faulty rules” cannot be used as an id. Use only letters, digits, hyphens and underscores.",
    "3: Unknown key “fr”. Possible here: de, en.",
    "4: Expected one of: day, night.",
    "7: The Team “reds” is already defined in line 6.",
    "10: Expected a text. Put numbers and words such as true in quotation marks.",
    "11: The Team “blues” is not defined in this file.",
    "13: This text is empty.",
    "15: Unknown key “colour”. Possible here: id, name, defaultTeam.",
    "18: “boss” is missing.",
    "18: The Role Type “jester” is not defined in this file.",
    "19: The number of players “5” is already defined in line 17.",
    "20: Expected a whole number, 0 or more.",
    "20: Expected a whole number, 0 or more.",
    "22: “deadVotes” is missing.",
    "23: The key “order” is already in line 22.",
    "24: The value of “needed” is missing.",
    "25: Expected several keys with values, one per line.",
  ]);
});

test("every error is worded in German as well", () => {
  const result = readRulebook(faultyRulebook);

  expect(result).toMatchObject({ accepted: false });
  if (result.accepted) return;
  expect(result.errors[3]?.message.de).toBe("Das Team „reds“ ist schon in Zeile 6 definiert.");
  for (const { message } of result.errors) expect(message.de).not.toBe(message.en);
});

test("references to unknown Roles and contradictory entries in a Role Set are errors", () => {
  const yaml = `formatVersion: 1
id: faulty
name: Faulty
roles:
  - { id: potter, name: Potter, roleType: worker, ability: Makes pots. }
  - { id: potter, name: Potter, roleType: worker, ability: Makes pots. }
firstNight:
  - { wakes: { role: poter }, hint: Wake. }
  - { wakes: { role: potter, team: reds }, hint: Wake. }
  - { wakes: potter, hint: Wake. }
  - wakes: { role: potter }
laterNights: none
`;

  expect(errorsOf(readRoleSet(yaml, "file"))).toEqual([
    "6: The Role “potter” is already defined in line 5.",
    "8: The Role “poter” is not defined in this file.",
    "9: Name either one role, one roleType or one team.",
    "10: Expected several keys with values, one per line.",
    "11: “hint” is missing.",
    "12: Expected a list whose entries start with a hyphen.",
  ]);
});

test.each([
  { missing: "startsWith", from: "startsWith: night\n" },
  { missing: "needed", from: "  needed: atLeastHalf\n" },
  { missing: "asNominee", from: "    asNominee: 1\n" },
  { missing: "formatVersion", from: "formatVersion: 1\n" },
])("a Rulebook without $missing is rejected", ({ missing, from }) => {
  const shortened = islandRulebook.replace(from, "");

  const [error, ...others] = errorsOf(readRulebook(shortened));

  expect(error).toContain(`“${missing}” is missing.`);
  expect(others).toEqual([]);
});

test("mistakes in the YAML itself are reported together with the others", () => {
  const yaml = islandRoleSet
    .replace('"Each night, choose another', "Each night: choose another")
    .replace("that night.\"", "that night.")
    .replace("roleType: oddity", "roletype: oddity")
    .replace("en: You have no Ability.", "en: @nothing");

  expect(errorsOf(readRoleSet(yaml, "file"))).toEqual([
    `${lineOf(yaml, "Each night: choose")}: A text that contains a colon followed by a space needs quotation marks around it.`,
    `${lineOf(yaml, "en: @nothing")}: A text that starts with a special character needs quotation marks around it.`,
    `${lineOf(yaml, "roletype")}: Unknown key “roletype”. Possible here: id, name, roleType, ability, markers, hint.`,
  ]);
});

test("a file of another format version is rejected for that alone", () => {
  expect(errorsOf(readRulebook("formatVersion: 2\nsomethingNew: true\n"))).toEqual([
    "1: Format version 2 is not supported. Supported is 1.",
  ]);
});

test.each(["", "# only a comment\n", "just words", "- a\n- list"])(
  "%j is rejected as a whole",
  (yaml) => {
    expect(errorsOf(readRulebook(yaml))).toHaveLength(1);
  },
);

test("names that JavaScript objects bring along are no ids and no keys", () => {
  const yaml = `${islandRoleSet}
__proto__: { roles: [] }
constructor: x
`.replace("id: goat-keeper", "id: __proto__").replace("id: kelp-farmer", "id: constructor");

  expect(errorsOf(readRoleSet(yaml, "file")).map((error) => error.replace(/^\d+: /, ""))).toEqual([
    "“__proto__” cannot be used as an id, because it has a meaning of its own in the program.",
    "“constructor” cannot be used as an id, because it has a meaning of its own in the program.",
    expect.stringContaining("Unknown key “__proto__”."),
    expect.stringContaining("Unknown key “constructor”."),
  ]);
});

test("aliases are rejected instead of expanded", () => {
  const yaml = `a: &a [x, x, x, x, x, x, x, x, x]
b: &b [*a, *a, *a, *a, *a, *a, *a, *a, *a]
c: &c [*b, *b, *b, *b, *b, *b, *b, *b, *b]
name: *c
`;

  expect(errorsOf(readRulebook(yaml))).toContain(
    "4: References with * are not supported. A text that starts with * needs quotation marks.",
  );
});

test.each([
  { name: "&Friends Island", error: "Anchors with &" },
  { name: "&Co", error: "Anchors with &" },
  { name: "! Beware", error: "Tags with !" },
  { name: "!Beware", error: "Tags with !" },
])("the name $name is rejected instead of cut", ({ name, error }) => {
  const errors = errorsOf(readRulebook(islandRulebook.replace("de: Inselregeln", `de: ${name}`)));

  expect(errors).toEqual([expect.stringContaining(error)]);
});

test("an anchor or a tag is one error in its own line", () => {
  const yaml = islandRulebook
    .replace("teams:", "teams: &teams")
    .replace("roleTypes:", "roleTypes: !types");

  expect(errorsOf(readRulebook(yaml))).toEqual([
    expect.stringContaining(`${lineOf(yaml, "&teams")}: Anchors with &`),
    expect.stringContaining(`${lineOf(yaml, "!types")}: Tags with !`),
  ]);
});

test.each([
  { kind: "deeply nested lists", yaml: "[".repeat(200_000) },
  { kind: "very many keys", yaml: Array.from({ length: 30_000 }, (_, i) => `k${i}:`).join("\n") },
  {
    kind: "very many missing counts",
    yaml: `roleTypes:\n${Array.from({ length: 9000 }, (_, i) => `- id: t${i}\n`).join("")}`
      + `roleCounts:\n${"- perRoleType: {}\n".repeat(7000)}`,
  },
])("a hostile file with $kind is rejected quickly", { timeout: 4000 }, ({ yaml }) => {
  const errors = errorsOf(readRulebook(yaml));

  expect(errors.length).toBeGreaterThan(0);
  expect(errors.length).toBeLessThanOrEqual(1001);
});

test("a Role Set names the Role Types and Teams that a Rulebook lacks, each once", () => {
  const rulebook = contentOf(readRulebook(islandRulebook));
  const yaml = islandRoleSet
    .replaceAll("roleType: resident", "roleType: guest")
    .replace("team: wreckers", "team: smugglers")
    .replace("wakes: { role: false-pilot }", "wakes: { roleType: smuggler }");
  const roleSet = contentOf(readRoleSet(yaml, "file"));

  expect(missingNames(roleSet, rulebook)).toEqual([
    { kind: "roleType", id: "guest" },
    { kind: "roleType", id: "smuggler" },
    { kind: "team", id: "smugglers" },
  ]);
});

test("a list of ids takes its Roles and their Night Order from the Rulebook", () => {
  const rulebook = contentOf(readRulebook(islandRulebookWithRoles));
  const file = JSON.stringify([
    { id: "_meta", name: "Calm Sea", author: "Anna", recommendedRulebook: "island-rules" },
    "lantern-thief",
    { id: "net-mender" },
  ], null, "\t");

  const result = readRoleSet(file, "file");
  const roleSet = completeRoleSet(contentOf(result), rulebook);

  expect(result).toMatchObject({ notice: undefined });
  expect(roleSet).toMatchObject({
    id: "Calm Sea", name: "Calm Sea", recommendedRulebook: "island-rules",
  });
  expect(roleSet.roles).toEqual([
    rulebook.roles.find((role) => role.id === "lantern-thief"),
    rulebook.roles.find((role) => role.id === "net-mender"),
  ]);
  expect(roleSet.firstNight.map((entry) => entry.wakes)).toEqual([
    { team: "wreckers" },
    undefined,
  ]);
  expect(roleSet.laterNights.map((entry) => entry.wakes)).toEqual([
    { role: "net-mender" },
    { role: "lantern-thief" },
  ]);
});

test.each([
  { heading: "no heading", file: '["net-mender"]' },
  { heading: "a blank name", file: '[{ "id": "_meta", "name": " " }, "net-mender"]' },
])("a list of ids with $heading is named after its file", ({ file }) => {
  expect(contentOf(readRoleSet(file, "Calm Sea"))).toMatchObject({
    id: "Calm Sea", name: "Calm Sea", picks: ["net-mender"],
  });
});

test("a list of ids names the Roles that the Rulebook lacks", () => {
  const rulebook = contentOf(readRulebook(islandRulebookWithRoles));
  const picks = contentOf(readRoleSet('["net-mender", "cloud-counter"]', "file"));

  expect(missingNames(picks, rulebook)).toEqual([{ kind: "role", id: "cloud-counter" }]);
});

test("a Night Order in a list of ids is accepted with a notice", () => {
  const file =
    '[{ "id": "_meta", "name": "Calm Sea", "otherNight": ["net-mender"] }, "net-mender"]';

  expect(readRoleSet(file, "file")).toMatchObject({
    accepted: true,
    notice: { en: "The Night Order in the file is not used; that of the Rulebook is." },
  });
});

test("described Roles, repeated Roles and faulty ids in a list are errors", () => {
  const file = `[
"net-mender",
"net-mender",
{ "id": "cloud-counter", "name": "Cloud Counter" },
"cloud counter",
7
]`;

  expect(errorsOf(readRoleSet(file, "file"))).toEqual([
    "3: The Role “net-mender” is already defined in line 2.",
    "4: This Role is described here. A list can only name Roles of the Rulebook.",
    "5: “cloud counter” cannot be used as an id. Use only letters, digits, hyphens and underscores.",
    "6: Expected a text. Put numbers and words such as true in quotation marks.",
  ]);
});

test("the Roles of a Rulebook may use only its own Role Types and Teams", () => {
  const yaml = islandRulebookWithRoles
    .replace("roleType: oddity\n    ability", "roleType: guest\n    ability")
    .replace("wakes: { team: wreckers }", "wakes: { team: smugglers }");

  expect(errorsOf(readRulebook(yaml))).toEqual([
    `${lineOf(yaml, "roleType: guest")}: The Role Type “guest” is not defined in this file.`,
    `${lineOf(yaml, "team: smugglers")}: The Team “smugglers” is not defined in this file.`,
  ]);
});
