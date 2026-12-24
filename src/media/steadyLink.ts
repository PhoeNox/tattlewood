// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import { calmStatus, type CalmStatus } from "./calmStatus";
import { isSamePictureSize, type PictureSize } from "./pictureSize";
import {
  isSameStatus,
  type LinkRole, type LinkState, type MediaLink, type MediaStatus, type SentMedia, type SignalPath,
} from "./mediaLink";

/** What this page has of the other side. */
export interface LinkMedia {
  readonly connection: LinkState;
  /** Only while connecting again, after an attempt has failed or a connection was lost. */
  readonly isRetry?: boolean;
  /** Only while the other side is connected and sends one. */
  readonly picture?: MediaStream;
  /** Only while the other side is connected; it is silent while their microphone is off. */
  readonly sound?: MediaStream;
  /** Only while the other side is connected and has told it. */
  readonly status?: MediaStatus;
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
  /**
   * Holds for every later attempt as well. The other side is told nothing unless its status has
   * changed, because even the same one again would tell that something happened here.
   */
  readonly share: (media: SharedMedia) => void;
  readonly receive: (text: string) => void;
  /** Tells whether there was a connection to send over; nothing is kept for a later one. */
  readonly sendText: (text: string) => boolean;
  readonly close: () => void;
}

export interface SteadyLinkOptions {
  readonly role: LinkRole;
  readonly shared: SharedMedia;
  readonly send: (text: string) => void;
  /** What the other side has sent over the direct connection, beside its status. */
  readonly hearText: (text: string) => void;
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
  /** Not the first one of this link; a vain wait for the first offer is no attempt. */
  readonly isRetry: boolean;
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
  const { role, send, hearText, connect, mayAnswer, mayChangeStatus, nextAttempt, clock } = options;
  const media = writable<LinkMedia>({ connection: "connecting" });
  let { shared } = options;
  let current: Attempt | undefined;
  let lastNumber = 0;
  let cancelTimer = () => {};

  function start(number: number) {
    end();
    const attempt: Attempt = {
      number, isRetry: lastNumber > 0, deliver: () => {}, connection: "connecting", received: {},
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
    link.onText((text) => {
      // the Seat may have gone to someone else since a closed link was used
      if (attempt === current) hearText(text);
    });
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

  function give({ link }: Attempt) {
    link?.send(shared.sent, shared.size);
    link?.tell(shared.status);
  }

  function show(attempt: Attempt) {
    if (attempt !== current) return;
    const { connection, isRetry, received, status } = attempt;
    const hasStatus = connection === "connected" && status !== undefined;
    const isSeen = hasStatus && status.sendsPicture;
    media.set({
      connection,
      ...(connection === "connecting" && isRetry && { isRetry }),
      sound: received.sound,
      ...(isSeen && { picture: received.picture }),
      ...(hasStatus && { status }),
    });
  }

  function share(next: SharedMedia) {
    const before = shared;
    shared = next;
    if (current?.connection !== "connected") return;
    const { link } = current;
    if (!isSameSent(next, before)) link?.send(next.sent, next.size);
    if (!isSameStatus(next.status, before.status)) link?.tell(next.status);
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

  function sendText(text: string): boolean {
    if (current?.connection !== "connected") return false;
    current.link?.sendText(text);
    return true;
  }

  if (role === "offering") {
    startNext();
  } else {
    cancelTimer = clock.after(ATTEMPT_LIMIT_MS, fail);
  }

  return { media, share, receive, sendText, close: end };
}

function isSameSent({ sent, size }: SharedMedia, other: SharedMedia): boolean {
  return sent.sound === other.sent.sound
    && sent.picture === other.sent.picture
    && isSamePictureSize(size, other.size);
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
