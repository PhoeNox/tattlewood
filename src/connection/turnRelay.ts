// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord } from "../json";

/** A relay of the Moderator for the direct connection, for Players behind strict firewalls. */
export interface TurnRelay {
  readonly url: string;
  readonly username: string;
  readonly credential: string;
}

/** The form of RFC 7065: host or [IPv6], optional port and transport. */
const HOST = /(?:\[[0-9A-Fa-f:.]+\]|[\w.~%!$&'()*+,;=-]+)/.source;
const PORT = /(?::(\d{1,5}))?/.source;
const TRANSPORT = /(?:\?transport=(?:udp|tcp))?/.source;
const TURN_ADDRESS = new RegExp(`^turns?:${HOST}${PORT}${TRANSPORT}$`);
const MAX_PORT = 65_535;

export function isTurnAddress(url: string): boolean {
  const match = TURN_ADDRESS.exec(url);
  return match !== null && Number(match[1] ?? 0) <= MAX_PORT;
}

export function readTurnRelay(value: unknown): TurnRelay | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { url, username, credential } = value;
  if (
    typeof url !== "string"
    || !isTurnAddress(url)
    || typeof username !== "string"
    || typeof credential !== "string"
  ) {
    return undefined;
  }
  return { url, username, credential };
}
