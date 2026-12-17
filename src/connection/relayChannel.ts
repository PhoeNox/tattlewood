// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  acceptanceIn,
  isEndOfStoredEvents,
  isGenuine,
  publicKeyOf,
  publishMessage,
  readEventMessage,
  signedRoomEvent,
  subscribeMessage,
  type NostrEvent,
} from "./nostrEvent";
import { openRelayRoom } from "./relayRoom";

export interface RelaySocket {
  /** Does nothing unless the socket is open. */
  readonly send: (text: string) => void;
  readonly close: () => void;
}

export interface RelaySocketEvents {
  readonly onOpen: () => void;
  readonly onText: (text: string) => void;
  readonly onGone: () => void;
}

export type OpenRelaySocket = (url: string, events: RelaySocketEvents) => RelaySocket;

export interface RelayNetwork {
  readonly openSocket: OpenRelaySocket;
  readonly relayUrls: readonly string[];
}

export interface RelayChannel {
  readonly publish: (text: string) => Promise<void>;
  /** Whether a relay is connected that has not refused the latest publication. */
  readonly reaches: () => boolean;
  readonly close: () => void;
}

export const publicRelays: RelayNetwork = {
  openSocket: openBrowserSocket,
  relayUrls: [
    "wss://relay.damus.io",
    "wss://nos.lol",
    "wss://relay.primal.net",
    "wss://relay.snort.social",
  ],
};

export const RELAY_RETRY_MS = 10_000;
export const RELAY_KEEPALIVE_MS = 60_000;
/** Relays refuse room events older than a minute, and a refusal would count against them. */
export const RESEND_LIMIT_MS = 30_000;
const MS_PER_SECOND = 1000;

interface Relay {
  readonly socket: RelaySocket;
  connected: boolean;
  answered: boolean;
  /** Has had a whole keepalive period to answer. */
  overdue: boolean;
  caughtUp: boolean;
  readonly storedEventIds: Set<string>;
}

const SUBSCRIPTION_ID = "tattlewood-room";

/** Carries encrypted, signed messages between everyone who knows the secret of the Room. */
export async function openRelayChannel(
  network: RelayNetwork,
  roomSecret: string,
  signingKey: string,
  onMessage: (sender: string, text: string) => void,
): Promise<RelayChannel> {
  const room = await openRelayRoom(roomSecret);
  const subscription = subscribeMessage(SUBSCRIPTION_ID, room.tag);
  const ownKey = publicKeyOf(signingKey);
  const relays = new Map<string, Relay>();
  const seenEventIds = new Set<string>();
  let latestEvent: NostrEvent | undefined;
  /** Kept across a reconnect that sends the latest message again, until the relay takes one. */
  const refusingUrls = new Set<string>();
  let open = true;

  function connect(url: string) {
    const socket = network.openSocket(url, {
      onOpen: () => {
        relay.connected = true;
        subscribe(relay);
        if (latestEvent !== undefined && isRecent(latestEvent)) {
          const publication = publishMessage(latestEvent);
          socket.send(publication);
        } else {
          refusingUrls.delete(url);
        }
      },
      onText: (text) => {
        if (isEndOfStoredEvents(text)) {
          relay.answered = true;
          relay.caughtUp = true;
          return;
        }
        const accepted = acceptanceIn(text);
        if (accepted !== undefined) {
          if (accepted) {
            refusingUrls.delete(url);
          } else {
            refusingUrls.add(url);
          }
          return;
        }
        const event = readEventMessage(text);
        if (event === undefined || relay.storedEventIds.has(event.id)) {
          return;
        }
        if (relay.caughtUp) {
          void receive(event);
        } else {
          relay.storedEventIds.add(event.id);
        }
      },
      onGone: () => {
        relay.connected = false;
        setTimeout(() => reconnect(url), RELAY_RETRY_MS);
      },
    });
    const relay: Relay = {
      socket,
      connected: false,
      answered: false,
      overdue: false,
      caughtUp: false,
      storedEventIds: new Set(),
    };
    relays.set(url, relay);
  }

  function subscribe(relay: Relay) {
    relay.answered = false;
    relay.socket.send(subscription);
  }

  function checkRelays() {
    for (const relay of relays.values()) {
      if (!relay.connected) {
        continue;
      }
      if (relay.answered) {
        subscribe(relay);
      } else if (relay.overdue) {
        relay.socket.close();
      }
      relay.overdue = true;
    }
  }

  function reconnect(url: string) {
    if (open) {
      connect(url);
    }
  }

  async function receive(event: NostrEvent) {
    if (seenEventIds.has(event.id)) {
      return;
    }
    const text = await room.open(event.content, event.pubkey);
    if (text === undefined || !(await isGenuine(event))) {
      return;
    }
    if (open && !seenEventIds.has(event.id)) {
      seenEventIds.add(event.id);
      onMessage(event.pubkey, text);
    }
  }

  async function publish(text: string) {
    const content = await room.seal(text, ownKey);
    const event = await signedRoomEvent(signingKey, room.tag, content);
    const publication = publishMessage(event);
    latestEvent = event;
    relays.forEach(({ socket }) => socket.send(publication));
  }

  network.relayUrls.forEach(connect);
  // The browser can take very long to notice that a relay it only listens to has vanished.
  const keepalive = setInterval(checkRelays, RELAY_KEEPALIVE_MS);

  return {
    publish,
    reaches: () => [...relays].some(([url, relay]) => relay.connected && !refusingUrls.has(url)),
    close: () => {
      open = false;
      clearInterval(keepalive);
      relays.forEach(({ socket }) => socket.close());
    },
  };
}

/** Judged by the clock, as relays do; a timer would stand still while the device sleeps. */
function isRecent(event: NostrEvent): boolean {
  return Date.now() - event.created_at * MS_PER_SECOND < RESEND_LIMIT_MS;
}

function openBrowserSocket(url: string, events: RelaySocketEvents): RelaySocket {
  const webSocket = new WebSocket(url);
  webSocket.addEventListener("open", events.onOpen);
  webSocket.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      events.onText(event.data);
    }
  });
  webSocket.addEventListener("close", events.onGone);
  return {
    send: (text) => {
      if (webSocket.readyState === WebSocket.OPEN) {
        webSocket.send(text);
      }
    },
    close: () => webSocket.close(),
  };
}
