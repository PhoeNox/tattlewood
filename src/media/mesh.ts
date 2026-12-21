// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../session/allowance";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import { STATUS_LIMIT } from "./calmStatus";
import type { CameraDevice, Microphone } from "./captureDevices";
import { holdSpeech } from "./speechHold";
import { openDeviceSwitch, type DeviceState, type SwitchState } from "./deviceSwitch";
import type { LinkRole, MediaAdapters } from "./mediaLink";
import { isSamePictureSize, pictureSizeFor, type PictureSize } from "./pictureSize";
import type { Presence, PresenceId, Roster } from "./presence";
import { isReplaced, rosterChanges, takesPart } from "./rosterChanges";
import type { SeatId } from "../table/game";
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
  /** Only while the Camera is on and not hidden. */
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
   * By night nobody sends or shows a picture; the device stays on. The Moderator's direct status
   * counts too, because the game connection of a Player may be down at nightfall.
   */
  readonly camerasHidden: Readable<boolean>;
  /** Asks the browser for the device, or releases it, like turnCamera. */
  readonly turnMicrophone: (on: boolean) => void;
  readonly turnCamera: (on: boolean) => void;
}

/** What the mesh needs of the session, in the Moderator's browser as in that of a Player. */
export interface MeshTable {
  readonly roster: Readable<Roster>;
  /** Whether the game at this table says that Cameras are hidden. */
  readonly camerasHidden: Readable<boolean>;
  /** Of the game, whoever sits there; the size of the pictures follows it. */
  readonly seatCount: Readable<number>;
  /** The Seat this page sits at; the Moderator has none. */
  readonly ownSeat: Readable<SeatId | undefined>;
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
  self: PresenceId, table: MeshTable, media: MediaAdapters, clock: Clock,
): MediaMesh & { readonly close: () => void } {
  const microphone = openDeviceSwitch(media.devices.openMicrophone);
  const camera = openDeviceSwitch(openCamera);
  let microphoneNow: SwitchState<Microphone> = { deviceState: "off" };
  let cameraNow: SwitchState<CameraDevice> = { deviceState: "off" };
  let isPresent = false;
  let ownSeat: SeatId | undefined;
  let lastRoster: Roster = { presences: [] };
  let isHidden = false;
  let isSpeaking = false;
  let pictureSize = pictureSizeFor(0);
  let pictureSizeAsked: PictureSize = pictureSize;
  let stopListening = () => {};
  let isShownHidden = false;
  let lastShared = sharedNow();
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

  function followSeat(seat: SeatId | undefined) {
    ownSeat = seat;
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

  /** The table may have changed its size while the browser still asked for the device. */
  function followCamera(next: SwitchState<CameraDevice>) {
    const isNew = next.device !== undefined && next.device !== cameraNow.device;
    cameraNow = next;
    if (isNew && !isSamePictureSize(pictureSizeAsked, pictureSize)) next.device?.resize(pictureSize);
    update();
  }

  function followSeatCount(seatCount: number) {
    const next = pictureSizeFor(seatCount);
    if (isSamePictureSize(next, pictureSize)) return;
    pictureSize = next;
    cameraNow.device?.resize(next);
    update();
  }

  /** Whatever the Moderator told last stays in force, however it came and whatever breaks later. */
  function followModerator(next: boolean) {
    isHidden = next;
    update();
  }

  /** Only the Moderator, who is the one without a Seat, may tell whether it is night. */
  function hearModerator({ presence, media: before }: Neighbour, now: LinkMedia) {
    const isNews = now.camerasHidden !== undefined && now.camerasHidden !== before.camerasHidden;
    if (presence.seat === undefined && isNews) isHidden = now.camerasHidden;
  }

  function sharedNow(): SharedMedia {
    const sound = microphoneNow.device?.sound;
    const picture = cameraNow.device?.picture;
    return {
      size: pictureSize,
      sent: { sound, picture: isHidden ? undefined : picture },
      status: {
        microphoneOn: sound !== undefined,
        cameraOn: picture !== undefined,
        speaking: isSpeaking,
        camerasHidden: isHidden,
      },
    };
  }

  function ownNow(): OwnMedia {
    return {
      takesPart: isPresent,
      replaced: isReplaced(self, ownSeat, lastRoster),
      microphone: microphoneNow.deviceState,
      camera: cameraNow.deviceState,
      speaking: isSpeaking,
      picture: isHidden ? undefined : cameraNow.device?.picture,
    };
  }

  /** Draws everything anew, since each of the inputs can change what must be hidden. */
  function update() {
    if (isHidden !== isShownHidden) {
      isShownHidden = isHidden;
      camerasHidden.set(isHidden);
    }
    const shared = sharedNow();
    if (!isSameShared(shared, lastShared)) {
      lastShared = shared;
      neighbours.forEach(({ link }) => link.share(shared));
    }
    show();
    const nextOwn = ownNow();
    own.set(nextOwn);
  }

  function meet(presence: Presence, role: LinkRole) {
    const link = openSteadyLink({
      role,
      shared: sharedNow(),
      send: (signal) => table.sendSignal(presence.id, signal),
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
    const shown = [...neighbours.values()].map(({ presence, media }): OtherMedia => ({
      presence,
      connection: media.connection,
      sound: media.sound,
      microphoneOn: media.microphoneOn,
      speaking: media.speaking,
      picture: isHidden ? undefined : media.picture,
    }));
    others.set(shown);
  }

  table.onSignal((from, signal) => neighbours.get(from)?.link.receive(signal));
  table.camerasHidden.subscribe(followModerator);
  microphone.state.subscribe(followMicrophone);
  camera.state.subscribe(followCamera);
  table.seatCount.subscribe(followSeatCount);
  table.ownSeat.subscribe(followSeat);
  const stopFollowing = table.roster.subscribe(follow);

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
    close: () => {
      stopFollowing();
      follow({ presences: [] });
    },
  };
}

function isSameShared(shared: SharedMedia, other: SharedMedia): boolean {
  return isSamePictureSize(shared.size, other.size)
    && shared.sent.sound === other.sent.sound
    && shared.sent.picture === other.sent.picture
    && shared.status.microphoneOn === other.status.microphoneOn
    && shared.status.cameraOn === other.status.cameraOn
    && shared.status.speaking === other.status.speaking
    && shared.status.camerasHidden === other.status.camerasHidden;
}
