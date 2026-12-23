// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../session/allowance";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import { STATUS_LIMIT } from "./calmStatus";
import type { CameraDevice, Microphone } from "./captureDevices";
import { holdSpeech } from "./speechHold";
import { openDeviceSwitch, type DeviceState, type SwitchState } from "./deviceSwitch";
import type { GameFacts } from "./gameFacts";
import type { LinkRole, MediaAdapters } from "./mediaLink";
import { isSamePictureSize, pictureSizeFor, type PictureSize } from "./pictureSize";
import { personOf, type Presence, type PresenceId, type Roster } from "./presence";
import { isReplaced, rosterChanges, takesPart } from "./rosterChanges";
import type { SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { sharedWith, type Place } from "./sharing";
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
  /** The Camera is on, but nobody sees it because Cameras are hidden. */
  readonly unseen: boolean;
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
   * stays on. The Moderator's direct status counts too, because the game connection of a Player may
   * be down at nightfall.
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

/** The mesh as the session holds it. */
export interface OpenMediaMesh extends MediaMesh {
  /**
   * Tells what now holds in the game. Every call is news, also when nothing in it has changed:
   * whether Cameras are hidden then counts again, whatever the Moderator's direct status has said
   * since the call before. Until the first call no Cameras are hidden and there are no Seats.
   */
  readonly followGame: (facts: GameFacts) => void;
  /** Without a Private Talk this page is at the table. */
  readonly followTalk: (talk?: MeshTalk) => void;
  /** For news that it is day which arrives ahead of the game. */
  readonly followDay: () => void;
  /**
   * The Moderator's direct status can tell of nightfall or morning before anything else does. Both
   * end every Private Talk, so whoever listens ends the own one through followTalk.
   */
  readonly onDirectNightChange: (listener: () => void) => void;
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
  readonly presence: Presence;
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
  let ownSeat: SeatId | undefined;
  let lastRoster: Roster = { presences: [] };
  let isHidden = false;
  let ownTalk: MeshTalk | undefined;
  let nightChanged = () => {};
  let isSpeaking = false;
  let seatCount = 0;
  let pictureSize = pictureSizeFor(seatCount);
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
  let lastAttempt = 0;

  function follow(roster: Roster) {
    turnRelay = roster.turnRelay;
    lastRoster = roster;
    const linked = [...neighbours.values()].map((neighbour) => neighbour.presence);
    const { open, close } = rosterChanges(self, roster, linked);
    close.forEach(leave);
    open.forEach(({ to, role }) => meet(to, role));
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

  /** Whatever the Moderator told last stays in force, however it came and whatever breaks later. */
  function followGame(facts: GameFacts) {
    isHidden = facts.camerasHidden;
    ownSeat = facts.ownSeat;
    seatCount = facts.seatCount;
    resizePictures();
    update();
  }

  function followTalk(talk?: MeshTalk) {
    const returnsToTable = ownTalk !== undefined && talk === undefined;
    ownTalk = talk;
    // before anything is shared anew, so that nobody at the table is sent a picture at talk size
    resizePictures();
    // nothing said in the talk is for the table; a voice that goes on is heard anew
    if (returnsToTable) speech.startAfresh();
    update();
  }

  function followDay() {
    isHidden = false;
    update();
  }

  function placeOf(presence: Presence): Place {
    if (ownTalk === undefined) return "sameTable";
    const person = personOf(presence);
    return ownTalk.reached.has(person) ? "sameTalk" : "elsewhere";
  }

  /** By night nobody is shown at the table, this person included. */
  function hidesPictureAt(place: Place) {
    return isHidden && place !== "sameTalk";
  }

  function resizePictures() {
    const next = pictureSizeFor(seatCount, ownTalk?.size);
    if (isSamePictureSize(next, pictureSize)) return;
    pictureSize = next;
    cameraNow.device?.resize(next);
  }

  /** Only the Moderator may tell whether it is night. */
  function hearModerator({ presence, media: before }: Neighbour, now: LinkMedia) {
    const told = now.status?.camerasHidden;
    const isNews = told !== undefined && told !== before.status?.camerasHidden;
    if (isModerator(presence) && isNews) followDirectNight(told);
  }

  function followDirectNight(hidden: boolean) {
    const isChange = hidden !== isHidden;
    isHidden = hidden;
    if (isChange) nightChanged();
  }

  function sharedNow(presence: Presence): SharedMedia {
    const own = {
      sound: microphoneNow.device?.sound,
      picture: cameraNow.device?.picture,
      speaking: isSpeaking,
      size: pictureSize,
    };
    const receiver = {
      place: placeOf(presence), isModerator: isModerator(presence), camerasHidden: isHidden,
    };
    return sharedWith(own, receiver);
  }

  function ownNow(): OwnMedia {
    const ownPlace = ownTalk === undefined ? "sameTable" : "sameTalk";
    const hidesPicture = hidesPictureAt(ownPlace);
    return {
      takesPart: isPresent,
      replaced: isReplaced(self, ownSeat, lastRoster),
      microphone: microphoneNow.deviceState,
      camera: cameraNow.deviceState,
      speaking: isSpeaking,
      picture: hidesPicture ? undefined : cameraNow.device?.picture,
      unseen: hidesPicture && cameraNow.deviceState === "on",
    };
  }

  /** Draws everything anew, since each of the inputs can change what must be hidden. */
  function update() {
    if (isHidden !== isShownHidden) {
      isShownHidden = isHidden;
      camerasHidden.set(isHidden);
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
      connect: (signals) => media.connect(role, signals, turnRelay),
      mayAnswer: () => mayAnswer(presence.id),
      mayChangeStatus: () => mayChangeStatus(presence.id),
      nextAttempt: () => (lastAttempt += 1),
      clock,
    });
    const neighbour: Neighbour = { link, presence, media: { connection: "connecting" } };
    neighbours.set(presence.id, neighbour);
    link.media.subscribe((linkMedia) => {
      hearModerator(neighbour, linkMedia);
      neighbour.media = linkMedia;
      update();
    });
  }

  function leave(id: PresenceId) {
    neighbours.get(id)?.link.close();
    neighbours.delete(id);
  }

  function show() {
    const shown = [...neighbours.values()].map(({ presence, media }): OtherMedia => {
      const place = placeOf(presence);
      return {
        ...media,
        presence,
        picture: hidesPictureAt(place) ? undefined : media.picture,
        sound: place === "elsewhere" ? undefined : media.sound,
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
    followGame,
    followTalk,
    followDay,
    onDirectNightChange: (listener) => {
      nightChanged = listener;
    },
    close: () => {
      stopFollowing();
      follow({ presences: [] });
    },
  };
}

function isModerator(presence: Presence): boolean {
  return personOf(presence) === theModerator;
}
