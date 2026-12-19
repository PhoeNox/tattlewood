// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import type { Readable } from "../session/readable";

/** Of two Presences one offers the connection and the other one answers. */
export type LinkRole = "offering" | "answering";

export type LinkState = "connecting" | "connected" | "failed";

/** Carries what both sides must tell each other before their direct connection opens. */
export interface SignalPath {
  readonly send: (signal: string) => void;
  readonly onSignal: (listener: (signal: string) => void) => void;
}

/** One attempt to connect two Presences directly; it is never used again once it has failed. */
export interface MediaLink {
  readonly state: Readable<LinkState>;
  readonly close: () => void;
}

export type ConnectMedia = (
  role: LinkRole, signals: SignalPath, turnRelay?: TurnRelay,
) => MediaLink;

/** What Cameras and voices need of the browser. */
export interface MediaAdapters {
  readonly connect: ConnectMedia;
}
