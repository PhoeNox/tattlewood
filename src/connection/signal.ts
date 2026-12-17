// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import { readTurnRelay, type TurnRelay } from "./turnRelay";

/**
 * What Player and Moderator tell each other over the relays until their direct connection opens.
 * The signature on each relay message names its sender, so an answer belongs to the knock
 * of the same sender, and an offer names the sender of the knock it replies to.
 * Session descriptions hold IP addresses and an offer may hold the credentials of a TURN relay,
 * so they are sealed for the other side alone:
 * everyone with the Invitation can read the rest.
 */
export type Signal =
  | { type: "knock" }
  | { type: "offer"; to: string; sealedSdp: string }
  | { type: "answer"; sealedSdp: string };

/** What the sealed part of an offer holds. */
export interface Offer {
  readonly sdp: string;
  readonly turnRelay?: TurnRelay;
}

export function writeOffer(offer: Offer): string {
  return JSON.stringify(offer);
}

export function readOffer(text: string): Offer | undefined {
  const offer = parseJson(text);
  if (!isRecord(offer) || typeof offer.sdp !== "string") {
    return undefined;
  }
  const turnRelay = readTurnRelay(offer.turnRelay);
  return turnRelay === undefined ? { sdp: offer.sdp } : { sdp: offer.sdp, turnRelay };
}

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
