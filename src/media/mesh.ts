// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import { STATUS_LIMIT } from "./calmStatus";
import type { CameraDevice, Microphone } from "./captureDevices";
import { holdSpeech } from "./speechHold";
import { openDeviceSwitch, type DeviceState, type SwitchState } from "./deviceSwitch";
import { noGameFacts, type GameFacts } from "./gameFacts";
import type { LinkRole, MediaAdapters } from "./mediaLink";
import { isSamePictureSize, pictureSizeFor, type PictureSize } from "./pictureSize";
import { personOf, type Presence, type PresenceId, type Roster } from "./presence";
import { isReplaced, rosterChanges, takesPart } from "./rosterChanges";
import { theModerator, type PersonId } from "../table/person";
import { mayHear, maySee, type Place } from "./secrecy";
import { sharedWith } from "./sharing";
import {
  openSteadyLink, RETRY_PAUSE_MS, type LinkMedia, type SharedMedia, type SteadyLink,
} from "./steadyLink";

/** What this page has of itself. */
export interface OwnMedia {
  /** Whoever does not can turn nothing on. */
  readonly takesPart: boolean;
  /** A later page of this Seat takes part instead: the Roster names another one at this Seat. */
  readonly replaced: boolean;
  readonly microphone: DeviceState;
  readonly camera: DeviceState;
  /** Only while the microphone is on; it stays true a moment between words. */
  readonly speaking: boolean;
  /** Only while the Camera is on; by night only in a Private Talk, whose people see it. */
  readonly picture?: MediaStream;
}

/** What this page has of another Presence. */
export interface OtherMedia extends LinkMedia {
  readonly presence: Presence;
}

/** Connects this page directly with everyone else who takes part in Cameras and voices. */
export interface MediaMesh {
  readonly own: Readable<OwnMedia>;
  readonly others: Readable<readonly OtherMedia[]>;
  /**
   * By night nobody sends or shows a picture at the table, only within a Private Talk; the device
   * stays on.
   */
  readonly camerasHidden: Readable<boolean>;
  /** Asks the browser for the device, or releases it, like turnCamera. */
  readonly turnMicrophone: (on: boolean) => void;
  readonly turnCamera: (on: boolean) => void;
}

/** The Private Talk this page is in. */
export interface MeshTalk {
  /** How many people are in it, also those whom this page does not reach. */
  readonly size: number;
  /** Whom this page sends to and hears; whether it names this page's own person does not matter. */
  readonly reached: ReadonlySet<PersonId>;
}

/** Where this page is and what holds there; without a Private Talk it is at the table. */
export interface OwnPlace extends GameFacts {
  readonly talk?: MeshTalk;
}

/** The mesh as the session holds it. */
export interface OpenMediaMesh extends MediaMesh {
  /**
   * Takes all of it at once, so that the others are never told of a place this page was not at,
   * such as the table by night when a Private Talk ends in the morning.
   */
  readonly followPlace: (place: OwnPlace) => void;
  /** Tells whether there was a direct connection to send over; without one nothing is kept. */
  readonly sendText: (to: PersonId, text: string) => boolean;
  /** Who has sent a text is told by the connection it came over, whatever the text says. */
  readonly onText: (listener: (from: PersonId, text: string) => void) => void;
  readonly close: () => void;
}

/** Tells the mesh whom to connect with, and carries the signals until it has. */
export interface MeshTransport {
  readonly roster: Readable<Roster>;
  readonly sendSignal: (to: PresenceId, signal: string) => void;
  readonly onSignal: (listener: (from: PresenceId, signal: string) => void) => void;
}

/**
 * How often one Presence may have this page answer it. An honest one offers once per pause between
 * attempts at most, and each answer opens a connection, of which a browser has only so many.
 */
export const ANSWER_LIMIT: Limit = { uses: 3, milliseconds: RETRY_PAUSE_MS };

interface Neighbour {
  readonly link: SteadyLink;
  presence: Presence;
  media: LinkMedia;
}

export function openMediaMesh(
  self: PresenceId, transport: MeshTransport, media: MediaAdapters, clock: Clock,
): OpenMediaMesh {
  const microphone = openDeviceSwitch(media.devices.openMicrophone);
  const camera = openDeviceSwitch(openCamera);
  let microphoneNow: SwitchState<Microphone> = { deviceState: "off" };
  let cameraNow: SwitchState<CameraDevice> = { deviceState: "off" };
  let isPresent = false;
  let lastRoster: Roster = { presences: [] };
  let ownPlace: OwnPlace = noGameFacts;
  let isSpeaking = false;
  let pictureSize = pictureSizeFor(ownPlace.seatCount);
  let pictureSizeAsked: PictureSize = pictureSize;
  let stopListening = () => {};
  let isShownHidden = false;
  const own = writable(ownNow());
  const others = writable<readonly OtherMedia[]>([]);
  const camerasHidden = writable(isShownHidden);
  const neighbours = new Map<PresenceId, Neighbour>();
  const mayAnswer = allowance(clock, ANSWER_LIMIT);
  const mayChangeStatus = allowance(clock, STATUS_LIMIT);
  const speech = holdSpeech(clock, followSpeech);
  let turnRelay: Roster["turnRelay"];
  let passOnText: (from: PersonId, text: string) => void = () => {};
  let lastAttempt = 0;

  function follow(roster: Roster) {
    turnRelay = roster.turnRelay;
    lastRoster = roster;
    const linked = [...neighbours.values()].map((neighbour) => neighbour.presence);
    const { open, close } = rosterChanges(self, roster, linked);
    close.forEach(leave);
    open.forEach(({ to, role }) => meet(to, role));
    roster.presences.forEach(renew);
    isPresent = takesPart(self, roster);
    if (!isPresent) {
      microphone.turn(false);
      camera.turn(false);
    }
    update();
  }

  function followMicrophone(next: SwitchState<Microphone>) {
    const before = microphoneNow.device;
    microphoneNow = next;
    if (next.device !== before) listenTo(next.device);
    update();
  }

  /** Whoever has no microphone on does not speak. */
  function listenTo(device?: Microphone) {
    stopListening();
    stopListening = () => {};
    speech.stop();
    if (device !== undefined) stopListening = device.speaking.subscribe(speech.hear);
  }

  function followSpeech(next: boolean) {
    isSpeaking = next;
    update();
  }

  function openCamera() {
    pictureSizeAsked = pictureSize;
    return media.devices.openCamera(pictureSize);
  }

  /** Another size may hold by now than when the browser was asked for the device. */
  function followCamera(next: SwitchState<CameraDevice>) {
    const isNew = next.device !== undefined && next.device !== cameraNow.device;
    cameraNow = next;
    const isOutdated = !isSamePictureSize(pictureSizeAsked, pictureSize);
    if (isNew && isOutdated) next.device?.resize(pictureSize);
    update();
  }

  function followPlace(next: OwnPlace) {
    const returnsToTable = ownPlace.talk !== undefined && next.talk === undefined;
    ownPlace = next;
    // before anything is shared anew, so that nobody at the table is sent a picture at talk size
    resizePictures();
    // nothing said in the talk is for the table; a voice that goes on is heard anew
    if (returnsToTable) speech.startAfresh();
    update();
  }

  /**
   * Whoever is at the table knows of no other place. `ifNotReached` is the answer for someone whom
   * the own Private Talk does not reach.
   */
  function placeOf(presence: Presence, ifNotReached: Place): Place {
    const { talk } = ownPlace;
    if (talk === undefined) return "sameTable";
    const person = personOf(presence);
    return talk.reached.has(person) ? "sameTalk" : ifNotReached;
  }

  function resizePictures() {
    const { seatCount, talk } = ownPlace;
    const next = pictureSizeFor(seatCount, talk?.size);
    if (isSamePictureSize(next, pictureSize)) return;
    pictureSize = next;
    cameraNow.device?.resize(next);
  }

  function sharedNow(presence: Presence): SharedMedia {
    const own = {
      sound: microphoneNow.device?.sound,
      picture: cameraNow.device?.picture,
      speaking: isSpeaking,
      size: pictureSize,
    };
    const { camerasHidden } = ownPlace;
    const place = placeOf(presence, "outsideTalk");
    const isModerator = personOf(presence) === theModerator;
    const receiver = { place, isModerator, camerasHidden };
    return sharedWith(own, receiver);
  }

  function ownNow(): OwnMedia {
    const { ownSeat, talk, camerasHidden } = ownPlace;
    const place = talk === undefined ? "sameTable" : "sameTalk";
    const isSeen = maySee({ place, camerasHidden });
    return {
      takesPart: isPresent,
      replaced: isReplaced(self, ownSeat, lastRoster),
      microphone: microphoneNow.deviceState,
      camera: cameraNow.deviceState,
      speaking: isSpeaking,
      picture: isSeen ? cameraNow.device?.picture : undefined,
    };
  }

  /** Draws everything anew, since each of the inputs can change what must be hidden. */
  function update() {
    if (ownPlace.camerasHidden !== isShownHidden) {
      isShownHidden = ownPlace.camerasHidden;
      camerasHidden.set(isShownHidden);
    }
    neighbours.forEach(({ link, presence }) => {
      const shared = sharedNow(presence);
      link.share(shared);
    });
    show();
    const nextOwn = ownNow();
    own.set(nextOwn);
  }

  function meet(presence: Presence, role: LinkRole) {
    const link = openSteadyLink({
      role,
      shared: sharedNow(presence),
      send: (signal) => transport.sendSignal(presence.id, signal),
      hearText: (text) => passOnText(personOf(presence), text),
      connect: (signals) => media.connect(role, signals, turnRelay),
      mayAnswer: () => mayAnswer(presence.id),
      mayChangeStatus: () => mayChangeStatus(presence.id),
      nextAttempt: () => (lastAttempt += 1),
      clock,
    });
    const neighbour: Neighbour = { link, presence, media: { connection: "connecting" } };
    neighbours.set(presence.id, neighbour);
    link.media.subscribe((linkMedia) => {
      neighbour.media = linkMedia;
      update();
    });
  }

  function sendText(to: PersonId, text: string): boolean {
    const neighbour = [...neighbours.values()]
      .find(({ presence }) => personOf(presence) === to);
    return neighbour?.link.sendText(text) ?? false;
  }

  /** The same person has fewer hand-overs once the Moderator returns with an earlier game. */
  function renew(presence: Presence) {
    const neighbour = neighbours.get(presence.id);
    if (neighbour !== undefined) neighbour.presence = presence;
  }

  function leave(id: PresenceId) {
    neighbours.get(id)?.link.close();
    neighbours.delete(id);
  }

  /** Drops as well what the others still send because they are not told yet of what holds now. */
  function show() {
    const { camerasHidden } = ownPlace;
    const shown = [...neighbours.values()].map(({ presence, media }): OtherMedia => {
      // whoever is in another talk sends nothing here, so all others count as at the table
      const receiver = { place: placeOf(presence, "awayInTalk"), camerasHidden };
      return {
        ...media,
        presence,
        picture: maySee(receiver) ? media.picture : undefined,
        sound: mayHear(receiver) ? media.sound : undefined,
      };
    });
    others.set(shown);
  }

  transport.onSignal((from, signal) => neighbours.get(from)?.link.receive(signal));
  microphone.state.subscribe(followMicrophone);
  camera.state.subscribe(followCamera);
  const stopFollowing = transport.roster.subscribe(follow);

  return {
    own,
    others,
    camerasHidden,
    turnMicrophone: (on) => {
      if (isPresent) microphone.turn(on);
    },
    turnCamera: (on) => {
      if (isPresent) camera.turn(on);
    },
    followPlace,
    sendText,
    onText: (listener) => (passOnText = listener),
    close: () => {
      stopFollowing();
      follow({ presences: [] });
    },
  };
}
