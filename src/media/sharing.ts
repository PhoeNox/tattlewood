// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PictureSize } from "./pictureSize";
import type { SharedMedia } from "./steadyLink";

/** What this page could share, whoever gets it. */
export interface OwnDevices {
  /** Only while the microphone is on. */
  readonly sound?: MediaStream;
  /** Only while the Camera is on. */
  readonly picture?: MediaStream;
  readonly speaking: boolean;
  readonly size: PictureSize;
}

export interface Receiver {
  readonly isModerator: boolean;
  /** At the table, for everyone alike. */
  readonly camerasHidden: boolean;
}

/** The one place that decides what another person gets of this one, and is told about them. */
export function sharedWith(own: OwnDevices, receiver: Receiver): SharedMedia {
  const { sound, speaking, size } = own;
  const { isModerator, camerasHidden } = receiver;
  const picture = camerasHidden ? undefined : own.picture;
  const mayKnowMicrophone = isModerator || !camerasHidden;
  return {
    sent: { sound, picture },
    size,
    status: {
      microphoneOn: mayKnowMicrophone ? sound !== undefined : undefined,
      sendsPicture: picture !== undefined,
      speaking,
      camerasHidden,
    },
  };
}
