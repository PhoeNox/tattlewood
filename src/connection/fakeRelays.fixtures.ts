// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { NostrEvent } from "./nostrEvent";
import type { OpenRelaySocket, RelaySocket, RelaySocketEvents } from "./relayChannel";

interface Client {
  readonly url: string;
  readonly events: RelaySocketEvents;
  subscription?: string;
  open: boolean;
}

export interface FakeRelays {
  readonly openSocket: OpenRelaySocket;
  /** Every event that reached a relay, with repetitions. */
  readonly published: { url: string; event: NostrEvent }[];
  readonly connections: () => string[];
  /** Events that every relay sends to each new subscriber. */
  readonly stored: NostrEvent[];
  /** From now on the relay accepts messages but answers nothing. */
  readonly goSilent: (url: string) => void;
  /** From now on the relay refuses every event, as relays do with events from a wrong clock. */
  readonly refuse: (url: string) => void;
  readonly goDown: (url: string) => void;
  readonly comeUp: (url: string) => void;
  /** Passes an event on as if a client had published it. */
  readonly passOn: (url: string, event: NostrEvent) => void;
  /** Events for which this returns true reach the relay but nobody else. */
  loses: (event: NostrEvent) => boolean;
}

export function fakeRelays(): FakeRelays {
  const clients = new Set<Client>();
  const down = new Set<string>();
  const published: { url: string; event: NostrEvent }[] = [];
  const silent = new Set<string>();
  const refusing = new Set<string>();
  const stored: NostrEvent[] = [];

  function sendTo(client: Client, message: unknown[]) {
    const text = JSON.stringify(message);
    queueMicrotask(() => client.events.onText(text));
  }

  function passOn(url: string, event: NostrEvent) {
    for (const client of clients) {
      if (client.url === url && client.subscription !== undefined) {
        sendTo(client, ["EVENT", client.subscription, event]);
      }
    }
  }

  function take(client: Client, text: string) {
    const message = JSON.parse(text) as ["REQ", string] | ["EVENT", NostrEvent];
    if (message[0] === "REQ") {
      client.subscription = message[1];
      if (!silent.has(client.url)) {
        stored.forEach((event) => sendTo(client, ["EVENT", message[1], event]));
        sendTo(client, ["EOSE", message[1]]);
      }
      return;
    }
    const event = message[1];
    if (refusing.has(client.url)) {
      sendTo(client, ["OK", event.id, false, "invalid: ephemeral event expired"]);
      return;
    }
    published.push({ url: client.url, event });
    if (!silent.has(client.url)) {
      sendTo(client, ["OK", event.id, true, ""]);
    }
    if (!relays.loses(event)) {
      passOn(client.url, event);
    }
  }

  function disconnect(client: Client) {
    client.open = false;
    clients.delete(client);
    queueMicrotask(client.events.onGone);
  }

  function openSocket(url: string, events: RelaySocketEvents): RelaySocket {
    const client: Client = { url, events, open: false };
    queueMicrotask(() => {
      if (down.has(url)) {
        events.onGone();
        return;
      }
      client.open = true;
      clients.add(client);
      events.onOpen();
    });
    return {
      send: (text) => {
        if (client.open) {
          take(client, text);
        }
      },
      close: () => disconnect(client),
    };
  }

  const relays: FakeRelays = {
    openSocket,
    published,
    connections: () => [...clients].map((client) => client.url),
    stored,
    goSilent: (url) => silent.add(url),
    refuse: (url) => refusing.add(url),
    goDown: (url) => {
      down.add(url);
      [...clients].filter((client) => client.url === url).forEach(disconnect);
    },
    comeUp: (url) => down.delete(url),
    passOn,
    loses: () => false,
  };
  return relays;
}
