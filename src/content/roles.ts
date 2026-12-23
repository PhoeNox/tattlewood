// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { importMessages } from "./importMessages";
import type { RoleTypeId, TeamId } from "./rulebook";
import type { Text } from "./text";
import { defining, id, list, record, reference, text, type Read } from "./yamlFile";

export type RoleId = string;

export interface Role {
  id: RoleId;
  name: Text;
  roleType: RoleTypeId;
  ability: Text;
  markers: Text[];
  /** For the Moderator only. */
  hint?: Text;
}

export type Wakes = { role: RoleId } | { roleType: RoleTypeId } | { team: TeamId };

export interface NightEntry {
  wakes?: Wakes;
  hint: Text;
}

export function roles(roleType: Read<RoleTypeId>): Read<Role[]> {
  const readRoles = list(record(
    { id: defining("role", id), name: text, roleType, ability: text },
    { markers: list(text), hint: text },
  ));
  return (node, report) =>
    readRoles(node, report)?.map((role) => role && { ...role, markers: role.markers ?? [] });
}

export function nightEntries(
  roleType: Read<RoleTypeId>, team: Read<TeamId>,
): Read<NightEntry[]> {
  const named = record({}, { role: reference("role"), roleType, team });
  const wakes: Read<Wakes> = (node, report) => {
    const content = named(node, report);
    if (content === undefined) return undefined;
    if (Object.keys(content).length !== 1) {
      return report.error(node, importMessages.expectedOneToWake);
    }
    return content as Wakes;
  };
  return list(record({ hint: text }, { wakes }));
}
