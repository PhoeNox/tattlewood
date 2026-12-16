// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { importMessages } from "./importMessages";
import type { RoleTypeId, RulebookId, TeamId } from "./rulebook";
import type { Text } from "./text";
import {
  defining, formatVersion, id, list, readYamlFile, record, reference, text, type Read,
  type ReadResult,
} from "./yamlFile";

export type RoleId = string;

export interface RoleSet {
  id: string;
  formatVersion: 1;
  name: Text;
  recommendedRulebook?: RulebookId;
  roles: Role[];
  firstNight: NightEntry[];
  laterNights: NightEntry[];
}

export interface Role {
  id: RoleId;
  name: Text;
  roleType: RoleTypeId;
  ability: Text;
  markers: Text[];
  /** For the Moderator only. */
  hint?: Text;
}

export interface NightEntry {
  wakes?: { role: RoleId } | { team: TeamId };
  hint: Text;
}

const roleOrTeam = record({}, { role: reference("role"), team: id });

const wakes: Read<{ role: RoleId } | { team: TeamId }> = (node, report) => {
  const named = roleOrTeam(node, report);
  if (named === undefined) return undefined;
  const { role, team } = named;
  if ("role" in named === "team" in named) {
    return report.error(node, importMessages.expectedRoleOrTeam);
  }
  if (role !== undefined) return { role };
  return team === undefined ? undefined : { team };
};

const nightEntries = list(record({ hint: text }, { wakes }));

const roleSet = record(
  {
    formatVersion,
    id,
    name: text,
    roles: list(record(
      { id: defining("role", id), name: text, roleType: id, ability: text },
      { markers: list(text), hint: text },
    )),
    firstNight: nightEntries,
    laterNights: nightEntries,
  },
  { recommendedRulebook: id },
);

export function readRoleSet(yaml: string): ReadResult<RoleSet> {
  const result = readYamlFile(yaml, roleSet);
  if (!result.accepted) return result;
  const roles = result.content.roles.map((role) => ({ ...role, markers: role.markers ?? [] }));
  return { accepted: true, content: { ...result.content, roles } };
}
