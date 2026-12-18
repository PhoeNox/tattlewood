// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** What keeps Players from joining, as far as the browser of the Moderator can tell. */
export type RoomProblem = "relaysUnreachable" | "noDirectConnections" | "turnRelayRefused";

export interface HostedRoom {
  readonly invitation: string;
  readonly onArrival: (listener: (link: PeerLink) => void) => void;
  /** The listener gets the current problems at once and again whenever they change. */
  readonly onProblems: (listener: (problems: readonly RoomProblem[]) => void) => void;
  readonly close: () => void;
}

/** Why an attempt of a Player to connect was given up. */
export type ConnectionFailure = "relaysUnreachable" | "moderatorSilent" | "directConnectionFailed";

export interface JoinedRoom {
  /** Rejects with ConnectionFailed when this attempt is given up; another one may follow. */
  readonly connect: () => Promise<PeerLink>;
  readonly close: () => void;
}

export interface PeerLink {
  /** Never throws; a link that cannot send closes. */
  readonly send: (text: string) => void;
  readonly onMessage: (listener: (text: string) => void) => void;
  readonly closed: Promise<void>;
  readonly close: () => void;
}

export class ConnectionFailed extends Error {
  override name = "ConnectionFailed";
  readonly reason: ConnectionFailure;

  constructor(reason: ConnectionFailure, options?: ErrorOptions) {
    super(reason, options);
    this.reason = reason;
  }
}
