// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { defaultChatSettings, type ChatSettings } from "./chatSettings";
import { nightEntries, roles, type NightEntry, type Role } from "./roles";
import type { Text } from "./text";
import {
  defining, formatVersion, id, list, oneOf, readYamlFile, record, recordPerName, reference, text,
  wholeNumber, type ReadResult,
} from "./yamlFile";

export type RulebookId = string;
export type TeamId = string;
export type RoleTypeId = string;

export interface Rulebook {
  id: RulebookId;
  formatVersion: 1;
  name: Text;
  startsWith: "day" | "night";
  teams: Team[];
  roleTypes: RoleType[];
  roleCounts: RoleCount[];
  voting: VotingRules;
  /** How the Chats are set when a game with this Rulebook begins. */
  chats: ChatSettings;
  /** For Role Sets that only name Roles. */
  roles: Role[];
  firstNight: NightEntry[];
  laterNights: NightEntry[];
}

export interface Team {
  id: TeamId;
  name: Text;
}

export interface RoleType {
  id: RoleTypeId;
  name: Text;
  defaultTeam: TeamId;
}

export interface RoleCount {
  players: number;
  perRoleType: Record<RoleTypeId, number>;
}

export interface VotingRules {
  order: "inTurn" | "allAtOnce";
  needed: "atLeastHalf" | "moreThanHalf" | "none";
  deadVotes: "none" | "onePerDeath" | "onePerGame" | "unlimited";
  nominationsPerDay: { asNominator: number; asNominee: number };
}

const ownRoleType = reference("roleType");
const ownTeam = reference("team");
const ownNightEntries = nightEntries(ownRoleType, ownTeam);

const chatSettings = record({
  public: oneOf("none", "byDay", "always"),
  moderator: oneOf("none", "always"),
  players: record({
    between: oneOf("nobody", "neighbours", "everyone"),
    open: oneOf("byDay", "always"),
    readBy: oneOf("theTwo", "moderatorToo"),
    noticedBy: oneOf("nobody", "everyone"),
  }),
});

const rulebook = record({
  formatVersion,
  id,
  name: text,
  startsWith: oneOf("day", "night"),
  teams: list(record({ id: defining("team", id), name: text })),
  roleTypes: list(record({
    id: defining("roleType", id),
    name: text,
    defaultTeam: reference("team"),
  })),
  roleCounts: list(record({
    players: defining("playerCount", wholeNumber(1)),
    perRoleType: recordPerName("roleType", wholeNumber(0)),
  })),
  voting: record({
    order: oneOf("inTurn", "allAtOnce"),
    needed: oneOf("atLeastHalf", "moreThanHalf", "none"),
    deadVotes: oneOf("none", "onePerDeath", "onePerGame", "unlimited"),
    nominationsPerDay: record({ asNominator: wholeNumber(0), asNominee: wholeNumber(0) }),
  }),
}, {
  chats: chatSettings,
  roles: roles(ownRoleType),
  firstNight: ownNightEntries,
  laterNights: ownNightEntries,
});

export function readRulebook(yaml: string): ReadResult<Rulebook> {
  const result = readYamlFile(yaml, rulebook);
  if (!result.accepted) return result;
  const defaults = { chats: defaultChatSettings, roles: [], firstNight: [], laterNights: [] };
  const content = { ...defaults, ...result.content };
  return { accepted: true, content };
}
