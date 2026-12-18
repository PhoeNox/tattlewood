// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleId } from "../content/roleSet";
import type { TeamId } from "../content/rulebook";
import { changeSeat, type Game, type SeatId } from "./game";

/**
 * Role and Team of a Seat, each changed on its own. The believed values are what its Player sees,
 * once the Roles are shown.
 */
export interface SeatIdentity {
  readonly trueRole?: RoleId;
  readonly team?: TeamId;
  readonly believedRole?: RoleId;
  readonly believedTeam?: TeamId;
}

export type IdentityField = keyof SeatIdentity;

export type ChangeIdentity = {
  type: "changeIdentity";
  seat: SeatId;
  field: IdentityField;
  value: string | undefined;
};

export const noIdentity = {
  trueRole: undefined,
  team: undefined,
  believedRole: undefined,
  believedTeam: undefined,
} satisfies Record<IdentityField, undefined>;

export function changeIdentity(game: Game, { seat, field, value }: ChangeIdentity): Game {
  return changeSeat(game, seat, (other) => ({ ...other, [field]: value }));
}
