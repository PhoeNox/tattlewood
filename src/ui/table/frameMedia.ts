// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OtherMedia, OwnMedia } from "../../media/mesh";

/** What the frame of a person shows of their Camera and voice. */
export interface FrameMedia {
  /** Without one the frame is empty. */
  readonly picture?: MediaStream;
  /** As people know themselves from a mirror. */
  readonly mirrored: boolean;
  /** This person takes part, but is neither heard nor seen here for want of a direct connection. */
  readonly disconnected: boolean;
  /** As far as it is known. */
  readonly microphoneOff: boolean;
  /** The frame lights up, by day and by night, with or without a picture. */
  readonly speaking: boolean;
  /** Only the owner is told, and only while the Camera is on but nobody sees it. */
  readonly unseen: boolean;
}

export function ownFrameMedia(own: OwnMedia): FrameMedia {
  return {
    picture: own.picture,
    mirrored: true,
    disconnected: false,
    microphoneOff: own.takesPart && own.microphone !== "on",
    speaking: own.speaking,
    unseen: own.unseen,
  };
}

/** Of nobody for a person who does not take part. */
export function otherFrameMedia(other: OtherMedia | undefined): FrameMedia {
  return {
    picture: other?.picture,
    mirrored: false,
    disconnected: other !== undefined && other.connection !== "connected",
    microphoneOff: other?.status?.microphoneOn === false,
    speaking: other?.status?.speaking === true,
    unseen: false,
  };
}

/** Of someone in the same Private Talk, for the rest of it, also once the connection is back. */
export const separatedFrameMedia: FrameMedia = {
  mirrored: false, disconnected: true, microphoneOff: false, speaking: false, unseen: false,
};
