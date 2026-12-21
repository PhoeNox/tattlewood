// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import type { Readable } from "../session/readable";
import type { CaptureDevices } from "./captureDevices";

/** Of two Presences one offers the connection and the other one answers. */
export type LinkRole = "offering" | "answering";

export type LinkState = "connecting" | "connected" | "failed";

/** Carries what both sides must tell each other before their direct connection opens. */
export interface SignalPath {
  readonly send: (signal: string) => void;
  readonly onSignal: (listener: (signal: string) => void) => void;
}

/** Without a picture none is sent. */
export interface SentMedia {
  readonly picture?: MediaStream;
}

/** What a browser says about itself, directly to each other one. */
export interface MediaStatus {
  readonly cameraOn: boolean;
  /** Whether this browser sends no picture, because it is night. */
  readonly camerasHidden: boolean;
}

/** One attempt to connect two Presences directly; it is never used again once it has failed. */
export interface MediaLink {
  readonly state: Readable<LinkState>;
  /** May hold a picture that shows nothing, so the status of the other side decides. */
  readonly received: Readable<SentMedia>;
  /** Only while connected, like tell; replaces what was sent before. */
  readonly send: (media: SentMedia) => void;
  readonly tell: (status: MediaStatus) => void;
  readonly onStatus: (listener: (status: MediaStatus) => void) => void;
  readonly close: () => void;
}

export type ConnectMedia = (
  role: LinkRole, signals: SignalPath, turnRelay?: TurnRelay,
) => MediaLink;

/** What Cameras and voices need of the browser. */
export interface MediaAdapters {
  readonly connect: ConnectMedia;
  readonly devices: CaptureDevices;
}
