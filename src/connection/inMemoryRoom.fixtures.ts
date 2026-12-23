// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { inbox, type Inbox } from "./inbox";
import { ConnectionFailed, type HostedRoom, type JoinedRoom, type PeerLink } from "./room";

type TakeLink = (link: PeerLink) => void;
/** Delivers a message sent now when it arrives; the order of the messages has to stay. */
type Travel = (deliver: () => void) => void;

export interface InMemoryRoom {
  /** Opens the Room; may be called again after the hosted Room was closed. */
  readonly host: () => HostedRoom;
  readonly join: () => JoinedRoom;
  /** Joins with a slow connection in both directions; what is under way is lost with the link. */
  readonly joinSlowly: (travel: Travel) => JoinedRoom;
}

export function inMemoryRoom(): InMemoryRoom {
  const knocking = new Map<TakeLink, Travel>();
  let moderator: TakeLink | undefined;

  function connectKnocking() {
    if (moderator === undefined) {
      return;
    }
    for (const [player, travel] of knocking) {
      knocking.delete(player);
      const [moderatorLink, playerLink] = inMemoryLinks(travel);
      moderator(moderatorLink);
      player(playerLink);
    }
  }

  function host(): HostedRoom {
    return {
      invitation: "https://tattlewood.example/#join=in-memory",
      onArrival: (listener) => {
        moderator = listener;
        connectKnocking();
      },
      onProblems: (listener) => listener([]),
      close: () => {
        moderator = undefined;
      },
    };
  }

  function joinSlowly(travel: Travel): JoinedRoom {
    let leave = () => {};
    const connect = () =>
      new Promise<PeerLink>((resolve, reject) => {
        leave = () => {
          knocking.delete(resolve);
          reject(new ConnectionFailed("moderatorSilent"));
        };
        knocking.set(resolve, travel);
        connectKnocking();
      });
    return { connect, close: () => leave() };
  }

  return { host, join: () => joinSlowly(queueMicrotask), joinSlowly };
}

function inMemoryLinks(travel: Travel): [PeerLink, PeerLink] {
  let open = true;
  let markClosed = () => {};
  const closed = new Promise<void>((resolve) => {
    markClosed = resolve;
  });
  const close = () => {
    open = false;
    markClosed();
  };
  const toModerator = inbox();
  const toPlayer = inbox();
  const linkOver = (incoming: Inbox, outgoing: Inbox): PeerLink => ({
    send: (text) => {
      travel(() => {
        if (open) outgoing.deliver(text);
      });
    },
    onMessage: incoming.listen,
    closed,
    close,
  });
  return [linkOver(toModerator, toPlayer), linkOver(toPlayer, toModerator)];
}
