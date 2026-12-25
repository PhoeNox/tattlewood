// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { textIn, type Text } from "../../content/text";
import type { TeamId } from "../../content/rulebook";
import type { Language } from "../../language";
import type { PublicRole, PublicRoleSet } from "../../table/roleView";
import { nameOf } from "./nameOf";
import { shownTeam, type ShownTeam } from "./shownTeam";

/**
 * All that is told of a Role to someone who may know it, in their language. Where a Player was told
 * only a Team, there is neither Role Type nor Ability.
 */
export interface ToldRole {
  readonly name: string;
  readonly roleType?: string;
  readonly team?: ShownTeam;
  readonly ability?: string;
  /** Passed only to the Moderator. */
  readonly hint?: string;
  /** What it is to the reader, such as their Guess. */
  readonly remark?: string;
}

export function toldRole(
  role: PublicRole & { readonly hint?: Text }, team: TeamId | undefined,
  { roleTypes, teams }: Pick<PublicRoleSet, "roleTypes" | "teams">, language: Language,
): ToldRole {
  return {
    name: textIn(role.name, language),
    roleType: nameOf(roleTypes, role.roleType, language) ?? "",
    team: shownTeam(teams, team, language),
    ability: textIn(role.ability, language),
    hint: role.hint && textIn(role.hint, language),
  };
}

/** With the Team that a Role brings of itself. */
export function toldByItself(
  role: PublicRole, content: Pick<PublicRoleSet, "roleTypes" | "teams">, language: Language,
): ToldRole {
  const roleType = content.roleTypes.find(({ id }) => id === role.roleType);
  return toldRole(role, roleType?.defaultTeam, content, language);
}
