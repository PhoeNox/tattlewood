// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isRecord, parseJson } from "../json";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import type { LinkRole, LinkState, MediaLink, SignalPath } from "./mediaLink";

/** Stays connected with one other Presence by a new attempt after each failed one. */
export interface SteadyLink {
  readonly state: Readable<LinkState>;
  readonly receive: (text: string) => void;
  readonly close: () => void;
}

export interface SteadyLinkOptions {
  readonly role: LinkRole;
  readonly send: (text: string) => void;
  readonly connect: (signals: SignalPath) => MediaLink;
  /** Asked before each attempt that the other side starts; a refused one is ignored. */
  readonly mayAnswer: () => boolean;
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
}

export const ATTEMPT_LIMIT_MS = 20_000;
export const RETRY_PAUSE_MS = 10_000;

/** The offering side starts each attempt, and the answering side follows with the next offer. */
export function openSteadyLink(options: SteadyLinkOptions): SteadyLink {
  const { role, send, connect, mayAnswer, nextAttempt, clock } = options;
  const state = writable<LinkState>("connecting");
  let current: Attempt | undefined;
  let lastNumber = 0;
  let cancelTimer = () => {};

  function start(number: number) {
    end();
    const attempt: Attempt = { number, deliver: () => {} };
    current = attempt;
    lastNumber = number;
    state.set("connecting");
    cancelTimer = clock.after(ATTEMPT_LIMIT_MS, fail);
    attempt.link = connect({
      send: (signal) => {
        if (attempt === current) send(writeAttemptSignal({ attempt: number, signal }));
      },
      onSignal: (listener) => (attempt.deliver = listener),
    });
    attempt.link.state.subscribe((linkState) => follow(attempt, linkState));
  }

  function follow(attempt: Attempt, linkState: LinkState) {
    if (attempt !== current) return;
    if (linkState === "connected") {
      cancelTimer();
      state.set("connected");
    } else if (linkState === "failed") {
      fail();
    }
  }

  function fail() {
    end();
    state.set("failed");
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
    const link = current?.link;
    current = undefined;
    link?.close();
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

  return { state, receive, close: end };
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
