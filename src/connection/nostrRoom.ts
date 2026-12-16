// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writeInvitation, type InvitationContent, type RoomIdentity } from "./invitation";
import { createSigningKey, publicKeyOf, sharedSecretOf } from "./nostrEvent";
import {
  answerPeerConnection,
  createBrowserConnection,
  offerPeerConnection,
  type CreateConnection,
  type OfferingConnection,
} from "./peerConnection";
import { openRelayChannel, publicRelays, type RelayNetwork } from "./relayChannel";
import { openRelayRoom, type RelayRoom } from "./relayRoom";
import { ConnectionFailed, type HostedRoom, type JoinedRoom, type PeerLink } from "./room";
import { readSignal, writeSignal, type Signal } from "./signal";

export interface ConnectionNetwork extends RelayNetwork {
  readonly createConnection: CreateConnection;
}

const browserNetwork: ConnectionNetwork = {
  ...publicRelays,
  createConnection: createBrowserConnection,
};

/** Both sides repeat themselves at this pace, because relays may lose messages. */
export const REPEAT_MS = 4_000;
export const OFFER_LIMIT_MS = 20_000;
export const ANSWER_LIMIT_MS = 20_000;
const VISIT_LIMIT_MS = OFFER_LIMIT_MS + ANSWER_LIMIT_MS;

export function hostRoom(
  identity: RoomIdentity,
  pageAddress: string,
  network: ConnectionNetwork = browserNetwork,
): HostedRoom {
  const ownKey = publicKeyOf(identity.signingKey);
  const visits = new Map<string, Promise<OfferingConnection>>();
  let open = true;
  let welcome: (link: PeerLink) => void = (link) => link.close();

  async function offerTo(visitor: string, connection: Promise<OfferingConnection>) {
    const { offer } = await connection;
    const pair = await openPair(identity.signingKey, visitor);
    const sealedSdp = await pair.seal(offer, ownKey);
    const signal = writeSignal({ type: "offer", to: visitor, sealedSdp });
    const channel = await channelOpening;
    await channel.publish(signal);
  }

  async function receiveVisitor(visitor: string) {
    const connecting = offerPeerConnection(network.createConnection);
    visits.set(visitor, connecting);
    try {
      await offerTo(visitor, connecting);
      const link = await openedWithin(connecting, VISIT_LIMIT_MS);
      welcome(link);
    } catch (error) {
      rethrowUnlessConnectionFailed(error);
    } finally {
      visits.delete(visitor);
    }
  }

  async function receive(sender: string, text: string) {
    const signal = readSignal(text);
    const visit = visits.get(sender);
    if (signal?.type === "knock" && open) {
      await (visit === undefined ? receiveVisitor(sender) : offerTo(sender, visit));
    }
    if (signal?.type === "answer" && visit !== undefined) {
      const pair = await openPair(identity.signingKey, sender);
      const answer = await pair.open(signal.sealedSdp, sender);
      const connection = await visit;
      await connection.accept(answer ?? "");
    }
  }

  const channelOpening = openRelayChannel(
    network,
    identity.roomSecret,
    identity.signingKey,
    (sender, text) => void receive(sender, text),
  );

  return {
    invitation: writeInvitation(identity, pageAddress),
    onArrival: (listener) => {
      welcome = listener;
    },
    close: () => {
      open = false;
      void channelOpening.then((channel) => channel.close());
      visits.forEach((visit) => void visit.then((connection) => connection.close()));
    },
  };
}

export function joinRoom(
  invitation: InvitationContent,
  network: ConnectionNetwork = browserNetwork,
): JoinedRoom {
  let attempt = new AbortController();
  return {
    connect: () => {
      attempt = new AbortController();
      return knockUntilConnected(invitation, network, attempt.signal);
    },
    close: () => attempt.abort(),
  };
}

async function knockUntilConnected(
  invitation: InvitationContent,
  network: ConnectionNetwork,
  aborted: AbortSignal,
): Promise<PeerLink> {
  const signingKey = createSigningKey();
  const ownKey = publicKeyOf(signingKey);
  let takeOffer: (sealedSdp: string) => void = () => {};
  const offerArrival = new Promise<string>((resolve) => {
    takeOffer = resolve;
  });
  const receive = (sender: string, text: string) => {
    const signal = readSignal(text);
    if (
      sender === invitation.moderatorKey
      && signal?.type === "offer"
      && signal.to === ownKey
    ) {
      takeOffer(signal.sealedSdp);
    }
  };
  const channel = await openRelayChannel(network, invitation.roomSecret, signingKey, receive);
  let current: Signal = { type: "knock" };
  const say = () => void channel.publish(writeSignal(current));
  say();
  const repeating = setInterval(say, REPEAT_MS);
  try {
    const sealedOffer = await within(OFFER_LIMIT_MS, offerArrival, aborted);
    const pair = await openPair(signingKey, invitation.moderatorKey);
    const offer = await pair.open(sealedOffer, invitation.moderatorKey);
    const connection = await answerPeerConnection(offer ?? "", network.createConnection);
    const sealedAnswer = await pair.seal(connection.answer, ownKey);
    current = { type: "answer", sealedSdp: sealedAnswer };
    say();
    return await within(ANSWER_LIMIT_MS, connection.opened, aborted).catch((error: unknown) => {
      connection.close();
      throw error;
    });
  } finally {
    clearInterval(repeating);
    channel.close();
  }
}

/** Encrypts between two keys, hidden from everyone else with the Invitation. */
function openPair(signingKey: string, otherKey: string): Promise<RelayRoom> {
  const secret = sharedSecretOf(signingKey, otherKey);
  return openRelayRoom(secret);
}

async function openedWithin(
  connecting: Promise<OfferingConnection>, limit: number,
): Promise<PeerLink> {
  const connection = await connecting;
  const timer = setTimeout(connection.close, limit);
  try {
    return await connection.opened;
  } finally {
    clearTimeout(timer);
  }
}

function within<T>(limit: number, awaited: Promise<T>, aborted: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const giveUp = () => {
      clearTimeout(timer);
      reject(new ConnectionFailed("the attempt was given up"));
    };
    const timer = setTimeout(giveUp, limit);
    if (aborted.aborted) {
      giveUp();
    }
    aborted.addEventListener("abort", giveUp, { once: true });
    awaited.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function rethrowUnlessConnectionFailed(error: unknown) {
  if (!(error instanceof ConnectionFailed)) {
    throw error;
  }
}
