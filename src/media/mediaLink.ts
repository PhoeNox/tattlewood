// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import type { Readable } from "../session/readable";
import type { CaptureDevices } from "./captureDevices";
import type { PictureSize } from "./pictureSize";

/** Of two Presences one offers the connection and the other one answers. */
export type LinkRole = "offering" | "answering";

export type LinkState = "connecting" | "connected" | "failed";

/** Carries what both sides must tell each other before their direct connection opens. */
export interface SignalPath {
  readonly send: (signal: string) => void;
  readonly onSignal: (listener: (signal: string) => void) => void;
}

/** Without a picture or a sound none is sent. */
export interface SentMedia {
  readonly sound?: MediaStream;
  readonly picture?: MediaStream;
}

/** What a browser says about itself, directly to each other one. */
export interface MediaStatus {
  /** Only if the receiver may know it. */
  readonly microphoneOn?: boolean;
  /** To this receiver; a Camera that is on may be kept from them. */
  readonly sendsPicture: boolean;
  /** Whether this person speaks into a microphone that is on; it is measured only by them. */
  readonly speaking: boolean;
  /** Whether nobody sends or shows a picture at the table, because it is night. */
  readonly camerasHidden: boolean;
}

/** Compares every field that either has, so that none added later can be left out. */
export function isSameStatus(status: MediaStatus, other: MediaStatus | undefined): boolean {
  const fields = Object.keys({ ...status, ...other }) as (keyof MediaStatus)[];
  return other !== undefined && fields.every((field) => status[field] === other[field]);
}

/** One attempt to connect two Presences directly; it is never used again once it has failed. */
export interface MediaLink {
  readonly state: Readable<LinkState>;
  /**
   * Holds a picture and a sound as soon as it is connected, also while they show and say nothing;
   * whether there is a picture is told by the status of the other side.
   */
  readonly received: Readable<SentMedia>;
  /**
   * Only while connected, like tell; replaces what was sent before. A picture is sent to every
   * receiver as it is, and takes no more of the connection than the size allows.
   */
  readonly send: (media: SentMedia, size: PictureSize) => void;
  readonly tell: (status: MediaStatus) => void;
  readonly onStatus: (listener: (status: MediaStatus) => void) => void;
  /** Only while connected, like tell. */
  readonly sendText: (text: string) => void;
  readonly onText: (listener: (text: string) => void) => void;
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
