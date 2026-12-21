// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { TurnRelay } from "../connection/turnRelay";
import { writable, type Writable } from "../session/readable";
import { DeviceUnavailable, type CameraDevice, type DeviceProblem } from "./captureDevices";
import type {
  LinkState, MediaAdapters, MediaStatus, SentMedia, SignalPath,
} from "./mediaLink";

export interface InMemoryMedia extends MediaAdapters {
  /** While blocked, offers and answers are exchanged, but no link opens. */
  readonly block: (blocked: boolean) => void;
  /** Every open link fails at both ends. */
  readonly breakLinks: () => void;
  /** Of each attempt so far. */
  readonly turnRelays: readonly (TurnRelay | undefined)[];
  /** From now on no Camera can be opened, until it is called with undefined. */
  readonly failCameras: (reason: DeviceProblem | undefined) => void;
  /** Every one opened so far, by whomever. */
  readonly cameras: readonly InMemoryCamera[];
  /** What now arrives over all links, whether or not it is shown. */
  readonly picturesReceived: () => MediaStream[];
}

export interface InMemoryCamera extends CameraDevice {
  readonly isReleased: boolean;
  readonly unplug: () => void;
}

interface End {
  readonly state: Writable<LinkState>;
  readonly received: Writable<SentMedia>;
  hear: (status: MediaStatus) => void;
  partner?: End;
}

function inMemoryCamera(number: number): InMemoryCamera {
  let isReleased = false;
  let unplug = () => {};
  const ended = new Promise<void>((resolve) => (unplug = resolve));
  return {
    picture: { id: `picture ${number}` } as MediaStream,
    ended,
    release: () => (isReleased = true),
    get isReleased() {
      return isReleased;
    },
    unplug,
  };
}

/** As in a browser, an open link always has a picture, which shows nothing until one is sent. */
const blank = { id: "blank" } as MediaStream;

/** Links that find each other through their signals, like those of a browser. */
export function inMemoryMedia(): InMemoryMedia {
  const ends: End[] = [];
  const turnRelays: (TurnRelay | undefined)[] = [];
  const cameras: InMemoryCamera[] = [];
  let isBlocked = false;
  let cameraProblem: DeviceProblem | undefined;

  function open(end: End, partner: End) {
    if (isBlocked) return;
    end.partner = partner;
    partner.partner = end;
    end.received.set({ picture: blank });
    partner.received.set({ picture: blank });
    end.state.set("connected");
    partner.state.set("connected");
  }

  function fail(end: End) {
    const { partner } = end;
    if (partner === undefined) return;
    end.partner = undefined;
    partner.partner = undefined;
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

  function openCamera() {
    if (cameraProblem !== undefined) {
      const refusal = new DeviceUnavailable(cameraProblem);
      return Promise.reject(refusal);
    }
    const camera = inMemoryCamera(cameras.length + 1);
    cameras.push(camera);
    return Promise.resolve(camera);
  }

  return {
    connect: (role, signals, turnRelay) => {
      const end: End = {
        state: writable<LinkState>("connecting"),
        received: writable<SentMedia>({}),
        hear: () => {},
      };
      ends.push(end);
      turnRelays.push(turnRelay);
      (role === "offering" ? offer : answer)(end, signals);
      return {
        state: end.state,
        received: end.received,
        send: ({ picture = blank }) => end.partner?.received.set({ picture }),
        tell: (status) => end.partner?.hear(status),
        onStatus: (listener) => (end.hear = listener),
        close: () => fail(end),
      };
    },
    devices: { openCamera },
    block: (blocked) => {
      isBlocked = blocked;
    },
    breakLinks: () => ends.forEach(fail),
    turnRelays,
    failCameras: (reason) => {
      cameraProblem = reason;
    },
    cameras,
    picturesReceived: () => ends
      .flatMap(({ received }) => get(received).picture ?? [])
      .filter((picture) => picture !== blank),
  };
}
