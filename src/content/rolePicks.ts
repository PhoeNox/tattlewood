// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isMap, isScalar } from "yaml";
import { importMessages } from "./importMessages";
import type { RoleId } from "./roles";
import type { RulebookId } from "./rulebook";
import type { Text } from "./text";
import {
  defining, id, list, openRecord, plainText, type Read, type ReadResult,
} from "./yamlFile";

/** A Role Set that only names Roles of the Rulebook. */
export interface RolePicks {
  id: string;
  name: Text;
  recommendedRulebook?: RulebookId;
  picks: RoleId[];
}

export interface Heading {
  name?: string;
  recommendedRulebook?: RulebookId;
  hasNightOrder: boolean;
}

const headingId = "_meta";
const roleId = defining("role", id);

const possiblyBlank: Read<string> = (node, report) => {
  const isBlank = isScalar(node) && typeof node.value === "string" && node.value.trim() === "";
  return isBlank ? undefined : plainText(node, report);
};
const present: Read<true> = () => true;
const headingRecord = openRecord({
  id: roleId,
  name: possiblyBlank,
  recommendedRulebook: id,
  firstNight: present,
  otherNight: present,
});

const role = openRecord({ id: roleId });

const headingOrRole: Read<Heading | RoleId> = (node, report) => {
  if (!isMap(node)) return roleId(node, report);
  if (node.get("id") === headingId) {
    const heading = headingRecord(node, report);
    return heading && {
      name: heading.name?.trim(),
      recommendedRulebook: heading.recommendedRulebook,
      hasNightOrder: heading.firstNight === true || heading.otherNight === true,
    };
  }
  const isOnlyNamed = node.items.length === 1 && node.has("id");
  if (!isOnlyNamed) return report.error(node, importMessages.describedRole);
  return role(node, report)?.id;
};

export const roleList = list(headingOrRole);

/** Such a list has no id of its own, so its name serves as one. */
export function rolePicksFrom(
  entries: readonly (Heading | RoleId)[], nameIfNone: string,
): ReadResult<RolePicks> {
  const heading = entries.find((entry) => typeof entry !== "string");
  const name = heading?.name ?? nameIfNone;
  const content = {
    id: name,
    name,
    recommendedRulebook: heading?.recommendedRulebook,
    picks: entries.filter((entry) => typeof entry === "string"),
  };
  const notice = heading?.hasNightOrder ? importMessages.ownNightOrder : undefined;
  return { accepted: true, content, notice };
}
