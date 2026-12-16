// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";

/**
 * What Player and Moderator tell each other over the relays until their direct connection opens.
 * The signature on each relay message names its sender, so an answer belongs to the knock
 * of the same sender, and an offer names the sender of the knock it replies to.
 * Session descriptions hold IP addresses, so they are sealed for the other side alone:
 * everyone with the Invitation can read the rest.
 */
export type Signal =
  | { type: "knock" }
  | { type: "offer"; to: string; sealedSdp: string }
  | { type: "answer"; sealedSdp: string };

export function writeSignal(signal: Signal): string {
  return JSON.stringify(signal);
}

export function readSignal(text: string): Signal | undefined {
  const signal = parseJson(text);
  if (!isRecord(signal)) {
    return undefined;
  }
  const { type, to, sealedSdp } = signal;
  if (type === "knock") {
    return { type };
  }
  if (type === "offer" && typeof to === "string" && typeof sealedSdp === "string") {
    return { type, to, sealedSdp };
  }
  if (type === "answer" && typeof sealedSdp === "string") {
    return { type, sealedSdp };
  }
  return undefined;
}
