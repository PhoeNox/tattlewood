// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export interface HostedRoom {
  readonly invitation: string;
  readonly onArrival: (listener: (link: PeerLink) => void) => void;
  readonly close: () => void;
}

export interface JoinedRoom {
  /** Rejects with ConnectionFailed when this attempt is given up; another one may follow. */
  readonly connect: () => Promise<PeerLink>;
  readonly close: () => void;
}

export interface PeerLink {
  readonly send: (text: string) => void;
  readonly onMessage: (listener: (text: string) => void) => void;
  readonly closed: Promise<void>;
  readonly close: () => void;
}

export class ConnectionFailed extends Error {
  override name = "ConnectionFailed";
}
