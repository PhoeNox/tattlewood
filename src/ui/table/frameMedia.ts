// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from "../../language";
import type { OtherMedia, OwnMedia } from "../../media/mesh";
import { personOf } from "../../media/presence";
import { mayHear, mayKnowMicrophone, maySee, type Receiver } from "../../media/secrecy";
import { theModerator, type PersonId } from "../../table/person";
import { tableTexts as texts } from "./tableTexts";

/** What the frame of a person shows of their Camera and voice. */
export interface FrameMedia {
  /** Without one the frame is empty. */
  readonly picture?: MediaStream;
  /** As people know themselves from a mirror. */
  readonly mirrored: boolean;
  /** This person is away from the table, so their frame there is greyed out. */
  readonly away: boolean;
  /** This person takes part, but is neither heard nor seen here for want of a direct connection. */
  readonly disconnected: boolean;
  /** Told in a Private Talk only: the first attempt to connect with this person still runs. */
  readonly connecting: boolean;
  /** As far as the viewer may know it. */
  readonly microphoneOff: boolean;
  /** The frame lights up, by day and by night, with or without a picture. */
  readonly speaking: boolean;
  /** Only the owner is told, and only while the Camera is on but nobody at the table sees it. */
  readonly unseen: boolean;
}

/** What a page has of everyone, and whose page it is. */
export interface PageMedia {
  /** Nobody until the Player has a Seat. */
  readonly viewer?: PersonId;
  readonly own: OwnMedia;
  readonly others: readonly OtherMedia[];
}

/** By night a person can have a frame at the table and another one in the Private Talk at once. */
export type FramePlace = AtTable | InTalk;

interface AtTable {
  readonly at: "table";
  readonly camerasHidden: boolean;
  /** Whoever is in a Private Talk that the viewer may know of. */
  readonly away: ReadonlySet<PersonId>;
}

interface InTalk {
  readonly at: "talk";
  /** Whom the viewer neither hears nor sees for the rest of it, also once connected again. */
  readonly separatedFrom: readonly PersonId[];
}

interface PersonMedia {
  readonly isOwn: boolean;
  readonly picture?: MediaStream;
  readonly isConnected: boolean;
  /** Nothing is known yet of whether the two will be connected. */
  readonly isFirstAttempt: boolean;
  readonly microphoneOff: boolean;
  readonly speaking: boolean;
  readonly isOwnCameraOn: boolean;
}

export function frameMedia(person: PersonId, page: PageMedia, place: FramePlace): FrameMedia {
  const isOwn = person === page.viewer;
  const media = isOwn ? ownMedia(page.own) : otherMedia(person, page.others);
  return place.at === "table"
    ? shownAtTable(person, media, place, page.viewer)
    : shownInTalk(person, media, place);
}

function ownMedia(own: OwnMedia): PersonMedia {
  return {
    isOwn: true,
    picture: own.picture,
    isConnected: true,
    isFirstAttempt: false,
    microphoneOff: own.takesPart && own.microphone !== "on",
    speaking: own.speaking,
    isOwnCameraOn: own.camera === "on",
  };
}

/** Whoever does not take part has nothing that could be missing or off. */
function otherMedia(person: PersonId, others: readonly OtherMedia[]): PersonMedia {
  const other = others.find(({ presence }) => personOf(presence) === person);
  return {
    isOwn: false,
    picture: other?.picture,
    isConnected: other === undefined || other.connection === "connected",
    isFirstAttempt: other?.connection === "connecting" && other.isRetry !== true,
    microphoneOff: other?.status?.microphoneOn === false,
    speaking: other?.status?.speaking === true,
    isOwnCameraOn: false,
  };
}

function shownAtTable(
  person: PersonId, media: PersonMedia, { camerasHidden, away }: AtTable, viewer?: PersonId,
): FrameMedia {
  const isAway = away.has(person);
  const receiver: Receiver = {
    place: isAway ? "outsideTalk" : "sameTable",
    isModerator: viewer === theModerator,
    camerasHidden,
  };
  const isSeen = maySee(receiver);
  return {
    // by night the page may have a picture all the same, but only for its Private Talk
    picture: isSeen ? media.picture : undefined,
    mirrored: media.isOwn,
    away: isAway,
    disconnected: !media.isConnected,
    connecting: false,
    microphoneOff: mayKnowMicrophone(receiver) && media.microphoneOff,
    speaking: mayHear(receiver) && media.speaking,
    unseen: media.isOwnCameraOn && !isSeen && !isAway,
  };
}

function shownInTalk(
  person: PersonId, media: PersonMedia, { separatedFrom }: InTalk,
): FrameMedia {
  if (separatedFrom.includes(person)) return separatedInTalk;
  return {
    picture: media.picture,
    mirrored: media.isOwn,
    away: false,
    // the two do not hear each other for the rest of the talk, which the first attempt leaves open
    disconnected: !media.isConnected && !media.isFirstAttempt,
    connecting: media.isFirstAttempt,
    microphoneOff: media.microphoneOff,
    speaking: media.speaking,
    unseen: false,
  };
}

const separatedInTalk: FrameMedia = {
  mirrored: false, away: false, disconnected: true, connecting: false, microphoneOff: false,
  speaking: false, unseen: false,
};

/** What the message and the symbols in a frame mean, for a pointer that rests on what covers it. */
export function frameTitle(shown: FrameMedia, language: Language): string | undefined {
  const parts = [
    ...(shown.unseen ? [texts.unseenAtNightExplained[language]] : []),
    ...(shown.disconnected ? [texts.disconnected[language]] : []),
    ...(shown.microphoneOff ? [texts.microphoneOff[language]] : []),
  ];
  return parts.length === 0 ? undefined : parts.join("\n");
}
