// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { TurnRelay } from "../connection/turnRelay";
import { writable, type Writable } from "../session/readable";
import {
  DeviceUnavailable, type CameraDevice, type CaptureDevice, type DeviceProblem, type Microphone,
} from "./captureDevices";
import type { PictureSize } from "./pictureSize";
import type {
  ConnectMedia, LinkState, MediaAdapters, MediaStatus, SentMedia, SignalPath,
} from "./mediaLink";

/** The browsers of several people, connected with each other. */
export interface InMemoryNetwork {
  /** What the browser of this person offers; they may open several pages. */
  readonly adaptersOf: (person: string) => MediaAdapters;
}

export interface InMemoryMedia extends InMemoryNetwork {
  /** While blocked, offers and answers are exchanged, but no link opens. */
  readonly block: (blocked: boolean) => void;
  /** Every open link fails at both ends. */
  readonly breakLinks: () => void;
  /** Every open link between these two people fails at both ends. */
  readonly breakLinksBetween: (person: string, other: string) => void;
  /** Of each attempt so far. */
  readonly turnRelays: readonly (TurnRelay | undefined)[];
  /** From now on no Camera can be opened, until it is called with undefined. */
  readonly failCameras: (reason: DeviceProblem | undefined) => void;
  readonly failMicrophones: (reason: DeviceProblem | undefined) => void;
  /** Every one opened so far, by whomever. */
  readonly cameras: readonly (CameraDevice & InMemoryCamera)[];
  readonly microphones: readonly (Microphone & InMemoryMicrophone)[];
  /** What now arrives over all links, whether or not it is shown. */
  readonly picturesReceived: () => MediaStream[];
  readonly voicesReceived: () => MediaStream[];
  /**
   * What this person now gets of the other one over their open link, whatever their page makes of
   * it; nothing without an open link.
   */
  readonly arriving: (at: string, from: string) => Arriving | undefined;
  /** Of each open link that sends a picture. */
  readonly pictureSizesSent: () => PictureSize[];
}

/** Without the blank picture and the silence of a link that is sent none. */
export interface Arriving extends SentMedia {
  /** Everything told since the link opened; the last one holds. */
  readonly told: readonly MediaStatus[];
  /** Of each time a picture was sent since the link opened; the last one holds. */
  readonly sizes: readonly PictureSize[];
}

export interface InMemoryDevice extends CaptureDevice {
  readonly isReleased: boolean;
  readonly unplug: () => void;
}

export interface InMemoryCamera extends InMemoryDevice {
  /** What it was opened with, or resized to since. */
  size: PictureSize;
}

export interface InMemoryMicrophone extends InMemoryDevice {
  /** Whether a voice is heard at this microphone right now. */
  readonly speak: (isSpeaking: boolean) => void;
}

interface End {
  readonly person: string;
  readonly state: Writable<LinkState>;
  readonly received: Writable<SentMedia>;
  hear: (status: MediaStatus) => void;
  hearText: (text: string) => void;
  readonly told: MediaStatus[];
  readonly sizes: PictureSize[];
  partner?: End;
  sentPictureSize?: PictureSize;
}

function inMemoryDevice<Media>(media: Media): Media & InMemoryDevice {
  let isReleased = false;
  let unplug = () => {};
  const ended = new Promise<void>((resolve) => (unplug = resolve));
  return {
    ...media,
    ended,
    release: () => (isReleased = true),
    get isReleased() {
      return isReleased;
    },
    unplug,
  };
}

function openedOrRefused<Device>(
  device: Device, opened: Device[], problem?: DeviceProblem,
): Promise<Device> {
  if (problem !== undefined) {
    const refusal = new DeviceUnavailable(problem);
    return Promise.reject(refusal);
  }
  opened.push(device);
  return Promise.resolve(device);
}

/** As in a browser, an open link always has a picture and a sound, empty until one is sent. */
const blank = { id: "blank" } as MediaStream;
export const silence = { id: "silence" } as MediaStream;

/** Links that find each other through their signals, like those of a browser. */
export function inMemoryMedia(): InMemoryMedia {
  const ends: End[] = [];
  const turnRelays: (TurnRelay | undefined)[] = [];
  const cameras: (CameraDevice & InMemoryCamera)[] = [];
  const microphones: (Microphone & InMemoryMicrophone)[] = [];
  let isBlocked = false;
  let cameraProblem: DeviceProblem | undefined;
  let microphoneProblem: DeviceProblem | undefined;

  function open(end: End, partner: End) {
    if (isBlocked) return;
    end.partner = partner;
    partner.partner = end;
    end.received.set({ sound: silence, picture: blank });
    partner.received.set({ sound: silence, picture: blank });
    end.state.set("connected");
    partner.state.set("connected");
  }

  function fail(end: End) {
    const { partner } = end;
    if (partner === undefined) return;
    end.partner = undefined;
    partner.partner = undefined;
    end.sentPictureSize = undefined;
    partner.sentPictureSize = undefined;
    end.received.set({});
    partner.received.set({});
    end.state.set("failed");
    partner.state.set("failed");
  }

  function offer(end: End, signals: SignalPath) {
    signals.onSignal((answer) => open(end, ends[Number(answer)]));
    const name = ends.indexOf(end).toString();
    signals.send(name);
  }

  function answer(end: End, signals: SignalPath) {
    signals.onSignal(() => {
      const name = ends.indexOf(end).toString();
      signals.send(name);
    });
  }

  function openCamera(size: PictureSize) {
    const picture = { id: `picture ${cameras.length + 1}` } as MediaStream;
    const resize = (next: PictureSize) => {
      camera.size = next;
    };
    const camera = inMemoryDevice({ picture, size, resize });
    return openedOrRefused(camera, cameras, cameraProblem);
  }

  function openMicrophone() {
    const sound = { id: `voice ${microphones.length + 1}` } as MediaStream;
    const speaking = writable(false);
    const microphone = inMemoryDevice({ sound, speaking, speak: speaking.set });
    return openedOrRefused(microphone, microphones, microphoneProblem);
  }

  const connectAs = (person: string): ConnectMedia => (role, signals, turnRelay) => {
    const end: End = {
      person,
      state: writable<LinkState>("connecting"),
      received: writable<SentMedia>({}),
      hear: () => {},
      hearText: () => {},
      told: [],
      sizes: [],
    };
    ends.push(end);
    turnRelays.push(turnRelay);
    (role === "offering" ? offer : answer)(end, signals);
    return {
      state: end.state,
      received: end.received,
      send: ({ sound = silence, picture = blank }, size) => {
        end.sentPictureSize = picture === blank ? undefined : size;
        if (picture !== blank) end.partner?.sizes.push(size);
        end.partner?.received.set({ sound, picture });
      },
      tell: (status) => {
        end.partner?.told.push(status);
        end.partner?.hear(status);
      },
      onStatus: (listener) => (end.hear = listener),
      // later, as over a browser's channel, so that nobody is answered while still sending
      sendText: (text) => {
        const { partner } = end;
        queueMicrotask(() => partner?.hearText(text));
      },
      onText: (listener) => (end.hearText = listener),
      close: () => fail(end),
    };
  };

  function arriving(at: string, from: string): Arriving | undefined {
    const end = ends.findLast(({ person, partner }) => person === at && partner?.person === from);
    if (end === undefined) return undefined;
    const { sound, picture } = get(end.received);
    return {
      sound: sound === silence ? undefined : sound,
      picture: picture === blank ? undefined : picture,
      told: end.told,
      sizes: end.sizes,
    };
  }

  return {
    adaptersOf: (person) => ({
      connect: connectAs(person), devices: { openMicrophone, openCamera },
    }),
    block: (blocked) => {
      isBlocked = blocked;
    },
    breakLinks: () => ends.forEach(fail),
    breakLinksBetween: (person, other) => ends
      .filter((end) => end.person === person && end.partner?.person === other)
      .forEach(fail),
    turnRelays,
    failCameras: (reason) => {
      cameraProblem = reason;
    },
    failMicrophones: (reason) => {
      microphoneProblem = reason;
    },
    cameras,
    microphones,
    picturesReceived: () => ends
      .flatMap(({ received }) => get(received).picture ?? [])
      .filter((picture) => picture !== blank),
    pictureSizesSent: () => ends.flatMap(({ sentPictureSize }) => sentPictureSize ?? []),
    voicesReceived: () => ends
      .flatMap(({ received }) => get(received).sound ?? [])
      .filter((sound) => sound !== silence),
    arriving,
  };
}
