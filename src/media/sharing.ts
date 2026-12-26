// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PictureSize } from "./pictureSize";
import { mayHear, mayKnowMicrophone, maySee, type Receiver } from "./secrecy";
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

/** What another person gets of this one, and is told about them. */
export function sharedWith(own: OwnDevices, receiver: Receiver): SharedMedia {
  const isHeard = mayHear(receiver);
  const sound = isHeard ? own.sound : undefined;
  const picture = maySee(receiver) ? own.picture : undefined;
  return {
    sent: { sound, picture },
    size: own.size,
    status: {
      microphoneOn: mayKnowMicrophone(receiver) ? own.sound !== undefined : undefined,
      sendsPicture: picture !== undefined,
      speaking: isHeard && own.speaking,
      camerasHidden: receiver.camerasHidden,
    },
  };
}
