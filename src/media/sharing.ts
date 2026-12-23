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

/** Seen from the own page: whoever is at the table knows of no other place. */
export type Place = "sameTalk" | "sameTable" | "elsewhere";

export interface Receiver {
  readonly place: Place;
  readonly isModerator: boolean;
  /** At the table, for everyone alike. */
  readonly camerasHidden: boolean;
}

/** The one place that decides what another person gets of this one, and is told about them. */
export function sharedWith(own: OwnDevices, receiver: Receiver): SharedMedia {
  const { place, isModerator, camerasHidden } = receiver;
  const mayHear = place !== "elsewhere";
  const maySee = place === "sameTalk" || (place === "sameTable" && !camerasHidden);
  const mayKnowMicrophone = place === "sameTalk" || isModerator || !camerasHidden;
  const sound = mayHear ? own.sound : undefined;
  const picture = maySee ? own.picture : undefined;
  return {
    sent: { sound, picture },
    size: own.size,
    status: {
      microphoneOn: mayKnowMicrophone ? own.sound !== undefined : undefined,
      sendsPicture: picture !== undefined,
      speaking: mayHear && own.speaking,
      camerasHidden,
    },
  };
}
