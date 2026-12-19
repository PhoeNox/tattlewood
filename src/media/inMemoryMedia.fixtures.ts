// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TurnRelay } from "../connection/turnRelay";
import { writable, type Writable } from "../session/readable";
import type { LinkState, MediaAdapters, SignalPath } from "./mediaLink";

export interface InMemoryMedia extends MediaAdapters {
  /** While blocked, offers and answers are exchanged, but no link opens. */
  readonly block: (blocked: boolean) => void;
  /** Every open link fails at both ends. */
  readonly breakLinks: () => void;
  /** Of each attempt so far. */
  readonly turnRelays: readonly (TurnRelay | undefined)[];
}

interface End {
  readonly state: Writable<LinkState>;
  partner?: End;
}

/** Links that find each other through their signals, like those of a browser. */
export function inMemoryMedia(): InMemoryMedia {
  const ends: End[] = [];
  const turnRelays: (TurnRelay | undefined)[] = [];
  let isBlocked = false;

  function open(end: End, partner: End) {
    if (isBlocked) return;
    end.partner = partner;
    partner.partner = end;
    end.state.set("connected");
    partner.state.set("connected");
  }

  function fail(end: End) {
    const { partner } = end;
    if (partner === undefined) return;
    end.partner = undefined;
    partner.partner = undefined;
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

  return {
    connect: (role, signals, turnRelay) => {
      const end: End = { state: writable<LinkState>("connecting") };
      ends.push(end);
      turnRelays.push(turnRelay);
      (role === "offering" ? offer : answer)(end, signals);
      return { state: end.state, close: () => fail(end) };
    },
    block: (blocked) => {
      isBlocked = blocked;
    },
    breakLinks: () => ends.forEach(fail),
    turnRelays,
  };
}
