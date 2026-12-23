// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isSeq } from "yaml";
import { roleList, rolePicksFrom, type Heading, type RolePicks } from "./rolePicks";
import { nightEntries, roles, type NightEntry, type Role, type RoleId } from "./roles";
import type { Rulebook, RulebookId } from "./rulebook";
import type { Text } from "./text";
import {
  formatVersion, id, readYamlFile, record, text, type Read, type ReadResult,
} from "./yamlFile";

export interface RoleSet {
  id: string;
  name: Text;
  recommendedRulebook?: RulebookId;
  roles: Role[];
  firstNight: NightEntry[];
  laterNights: NightEntry[];
}

const anyNightEntries = nightEntries(id, id);

const roleSet = record(
  {
    formatVersion,
    id,
    name: text,
    roles: roles(id),
    firstNight: anyNightEntries,
    laterNights: anyNightEntries,
  },
  { recommendedRulebook: id },
);

const roleSetOrList: Read<RoleSet | (Heading | RoleId)[]> = (node, report) =>
  isSeq(node) ? roleList(node, report) : roleSet(node, report);

export function readRoleSet(file: string, nameIfNone: string): ReadResult<RoleSet | RolePicks> {
  const result = readYamlFile(file, roleSetOrList);
  if (!result.accepted) return result;
  const { content } = result;
  return Array.isArray(content)
    ? rolePicksFrom(content, nameIfNone)
    : { accepted: true, content };
}

/** Everything the Rulebook adds to a Role Set that only names Roles. */
export function completeRoleSet(chosen: RoleSet | RolePicks, rulebook: Rulebook): RoleSet {
  if (!("picks" in chosen)) return chosen;
  const { id, name, recommendedRulebook, picks } = chosen;
  const picked = new Set(picks);
  const isPicked = ({ wakes }: NightEntry) =>
    wakes === undefined || !("role" in wakes) || picked.has(wakes.role);
  return {
    id,
    name,
    recommendedRulebook,
    roles: picks.flatMap((pick) => rulebook.roles.filter((role) => role.id === pick)),
    firstNight: rulebook.firstNight.filter(isPicked),
    laterNights: rulebook.laterNights.filter(isPicked),
  };
}
