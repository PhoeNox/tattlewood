// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleSet } from "../../content/roleSet";
import { textIn } from "../../content/text";
import type { Language } from "../../language";
import type { Seat } from "../../table/game";
import { differingBeliefs } from "../../table/identity";
import { markersOf } from "../../table/markers";
import { nameOf } from "../table/nameOf";
import type { SeatLabels } from "../table/seatLabels";
import { tableTexts } from "../table/tableTexts";
import { moderatorScreenTexts } from "./moderatorScreenTexts";

export function moderatorSeatLabels(
  roleSet: RoleSet | undefined, seat: Seat, connected: boolean, language: Language,
): SeatLabels {
  const { believedRole } = differingBeliefs(seat);
  const believedName = nameOf(roleSet?.roles, believedRole, language) ?? "";
  const believed = believedRole === undefined ? [] : [tableTexts.believes[language](believedName)];
  const offline = connected ? [] : [moderatorScreenTexts.offline[language]];
  return {
    role: nameOf(roleSet?.roles, seat.trueRole, language),
    notes: [...believed, ...offline],
    markers: markersOf(seat).map(({ text }) => textIn(text, language)),
  };
}
