// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import { calmStatus, type CalmStatus } from "./calmStatus";
import type { PictureSize } from "./pictureSize";
import type {
  LinkRole, LinkState, MediaLink, MediaStatus, SentMedia, SignalPath,
} from "./mediaLink";

/** What this page has of the other side. */
export interface LinkMedia {
  readonly connection: LinkState;
  /** Only while the other side is connected and has its Camera on. */
  readonly picture?: MediaStream;
  /** Only while the other side is connected; it is silent while their microphone is off. */
  readonly sound?: MediaStream;
  /** Only while the other side is connected and has told it. */
  readonly microphoneOn?: boolean;
  /** Only while the other side is connected and has told it. */
  readonly speaking?: boolean;
  /** Only while the other side is connected and has told whether it hides the Cameras. */
  readonly camerasHidden?: boolean;
}

/** What this page gives to the other side. */
export interface SharedMedia {
  readonly sent: SentMedia;
  readonly size: PictureSize;
  readonly status: MediaStatus;
}

/** Stays connected with one other Presence by a new attempt after each failed one. */
export interface SteadyLink {
  readonly media: Readable<LinkMedia>;
  /** Holds for every later attempt as well. */
  readonly share: (media: SharedMedia) => void;
  readonly receive: (text: string) => void;
  readonly close: () => void;
}

export interface SteadyLinkOptions {
  readonly role: LinkRole;
  readonly shared: SharedMedia;
  readonly send: (text: string) => void;
  readonly connect: (signals: SignalPath) => MediaLink;
  /** Asked before each attempt that the other side starts; a refused one is ignored. */
  readonly mayAnswer: () => boolean;
  /** Asked before each change of the other side's status; a refused one has to wait. */
  readonly mayChangeStatus: () => boolean;
  /** Always greater than before, even for a Presence that was gone in between. */
  readonly nextAttempt: () => number;
  readonly clock: Clock;
}

/** Tells a late answer to an earlier attempt from one to the current attempt. */
interface AttemptSignal {
  readonly attempt: number;
  readonly signal: string;
}

interface Attempt {
  readonly number: number;
  deliver: (signal: string) => void;
  link?: MediaLink;
  connection: LinkState;
  received: SentMedia;
  status?: MediaStatus;
  calm?: CalmStatus;
}

export const ATTEMPT_LIMIT_MS = 20_000;
export const RETRY_PAUSE_MS = 10_000;

/** The offering side starts each attempt, and the answering side follows with the next offer. */
export function openSteadyLink(options: SteadyLinkOptions): SteadyLink {
  const { role, send, connect, mayAnswer, mayChangeStatus, nextAttempt, clock } = options;
  const media = writable<LinkMedia>({ connection: "connecting" });
  let { shared } = options;
  let current: Attempt | undefined;
  let lastNumber = 0;
  let cancelTimer = () => {};

  function start(number: number) {
    end();
    const attempt: Attempt = {
      number, deliver: () => {}, connection: "connecting", received: {},
    };
    current = attempt;
    lastNumber = number;
    show(attempt);
    cancelTimer = clock.after(ATTEMPT_LIMIT_MS, fail);
    const link = connect({
      send: (signal) => {
        if (attempt === current) send(writeAttemptSignal({ attempt: number, signal }));
      },
      onSignal: (listener) => (attempt.deliver = listener),
    });
    attempt.link = link;
    link.received.subscribe((received) => {
      attempt.received = received;
      show(attempt);
    });
    attempt.calm = calmStatus(clock, mayChangeStatus, (status) => {
      attempt.status = status;
      show(attempt);
    });
    link.onStatus(attempt.calm.hear);
    link.state.subscribe((linkState) => follow(attempt, linkState));
  }

  function follow(attempt: Attempt, linkState: LinkState) {
    if (attempt !== current) return;
    attempt.connection = linkState;
    if (linkState === "connected") {
      cancelTimer();
      give(attempt);
      show(attempt);
    } else if (linkState === "failed") {
      fail();
    }
  }

  function give({ link, connection }: Attempt) {
    if (connection !== "connected") return;
    link?.send(shared.sent, shared.size);
    link?.tell(shared.status);
  }

  function show(attempt: Attempt) {
    if (attempt !== current) return;
    const { connection, received, status } = attempt;
    const hasStatus = connection === "connected" && status !== undefined;
    const isSeen = hasStatus && status.cameraOn && !status.camerasHidden;
    media.set({
      connection,
      sound: received.sound,
      ...(isSeen && { picture: received.picture }),
      ...(hasStatus && {
        microphoneOn: status.microphoneOn,
        speaking: status.speaking,
        camerasHidden: status.camerasHidden,
      }),
    });
  }

  function share(next: SharedMedia) {
    shared = next;
    if (current !== undefined) give(current);
  }

  function fail() {
    end();
    media.set({ connection: "failed" });
    if (role === "offering") {
      cancelTimer = clock.after(RETRY_PAUSE_MS, startNext);
    }
  }

  function startNext() {
    const number = nextAttempt();
    start(number);
  }

  function end() {
    cancelTimer();
    const ended = current;
    current = undefined;
    ended?.calm?.stop();
    ended?.link?.close();
  }

  function receive(text: string) {
    const received = readAttemptSignal(text);
    if (received === undefined) return;
    if (role === "answering" && received.attempt > lastNumber && mayAnswer()) {
      start(received.attempt);
    }
    if (received.attempt === current?.number) {
      current.deliver(received.signal);
    }
  }

  if (role === "offering") {
    startNext();
  }

  return { media, share, receive, close: end };
}

function writeAttemptSignal(signal: AttemptSignal): string {
  return JSON.stringify(signal);
}

function readAttemptSignal(text: string): AttemptSignal | undefined {
  const message = parseJson(text);
  if (!isRecord(message)) return undefined;
  const { attempt, signal } = message;
  const isValid = typeof attempt === "number" && typeof signal === "string";
  return isValid ? { attempt, signal } : undefined;
}
