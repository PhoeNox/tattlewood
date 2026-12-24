// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { Readable } from "../session/readable";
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
import {
  ConnectionFailed,
  type ConnectionFailure,
  type HostedRoom,
  type JoinedRoom,
  type PeerLink,
  type RoomProblem,
} from "./room";
import { readOffer, readSignal, writeOffer, writeSignal, type Signal } from "./signal";
import type { TurnRelay } from "./turnRelay";

export interface ConnectionNetwork extends RelayNetwork {
  readonly createConnection: CreateConnection;
}

const browserNetwork: ConnectionNetwork = {
  ...publicRelays,
  createConnection: createBrowserConnection,
};

interface Visit {
  readonly connection: OfferingConnection;
  readonly turnRelay?: TurnRelay;
}

/** Both sides repeat themselves at this pace, because relays may lose messages. */
export const REPEAT_MS = 4_000;
export const OFFER_LIMIT_MS = 20_000;
export const ANSWER_LIMIT_MS = 20_000;
/** Long enough for the relays to connect, which happens anew after each loss. */
export const PROBLEM_CHECK_MS = 10_000;
const VISIT_LIMIT_MS = OFFER_LIMIT_MS + ANSWER_LIMIT_MS;

/** A change of the TURN relay counts from the next Player who connects. */
export function hostRoom(
  identity: RoomIdentity,
  pageAddress: string,
  turnRelaySetting: Readable<TurnRelay | undefined>,
  network: ConnectionNetwork = browserNetwork,
): HostedRoom {
  const ownKey = publicKeyOf(identity.signingKey);
  const visits = new Map<string, Promise<Visit>>();
  const canConnectDirectly = canCreate(network.createConnection);
  let reached = true;
  let turnRelayRefused = false;
  let probedTurnRelay: string | undefined;
  let open = true;
  let welcome: (link: PeerLink) => void = (link) => link.close();
  let tellProblems: (problems: readonly RoomProblem[]) => void = () => {};

  function problems(): RoomProblem[] {
    const relayProblems: RoomProblem[] = reached ? [] : ["relaysUnreachable"];
    const connectionProblems: RoomProblem[] = canConnectDirectly ? [] : ["noDirectConnections"];
    const turnProblems: RoomProblem[] = turnRelayRefused ? ["turnRelayRefused"] : [];
    return [...relayProblems, ...connectionProblems, ...turnProblems];
  }

  /** Probes it again only when the setting has changed. */
  function probeTurnRelay() {
    const turnRelay = get(turnRelaySetting);
    const key = writeTurnRelayKey(turnRelay);
    if (key === probedTurnRelay) return;
    probedTurnRelay = key;
    const withTurnRelay = () => network.createConnection(turnRelay);
    turnRelayRefused = turnRelay !== undefined && canConnectDirectly && !canCreate(withTurnRelay);
  }

  async function checkProblems() {
    const before = problems().join();
    const channel = await channelOpening;
    reached = channel.reaches();
    probeTurnRelay();
    const now = problems();
    if (now.join() !== before) {
      tellProblems(now);
    }
  }

  async function offerTo(visitor: string, visit: Promise<Visit>) {
    const { connection, turnRelay } = await visit;
    const offer = writeOffer({ sdp: connection.offer, turnRelay });
    const pair = await openPair(identity.signingKey, visitor);
    const sealedSdp = await pair.seal(offer, ownKey);
    const signal = writeSignal({ type: "offer", to: visitor, sealedSdp });
    const channel = await channelOpening;
    await channel.publish(signal);
  }

  async function receiveVisitor(visitor: string) {
    const turnRelay = get(turnRelaySetting);
    const visit = offerPeerConnection(network.createConnection, turnRelay)
      .then((connection) => ({ connection, turnRelay }));
    visits.set(visitor, visit);
    try {
      await offerTo(visitor, visit);
      const { connection } = await visit;
      const link = await openedWithin(connection, VISIT_LIMIT_MS);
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
    if (signal?.type === "knock" && open && canConnectDirectly) {
      await (visit === undefined ? receiveVisitor(sender) : offerTo(sender, visit));
    }
    if (signal?.type === "answer" && visit !== undefined) {
      const pair = await openPair(identity.signingKey, sender);
      const answer = await pair.open(signal.sealedSdp, sender);
      const { connection } = await visit;
      await connection.accept(answer ?? "");
    }
  }

  probeTurnRelay();
  const channelOpening = openRelayChannel(
    network,
    identity.roomSecret,
    identity.signingKey,
    (sender, text) => void receive(sender, text),
  );
  const problemChecks = setInterval(() => void checkProblems(), PROBLEM_CHECK_MS);

  return {
    invitation: writeInvitation(identity, pageAddress),
    onArrival: (listener) => {
      welcome = listener;
    },
    onProblems: (listener) => {
      tellProblems = listener;
      const now = problems();
      listener(now);
    },
    close: () => {
      open = false;
      clearInterval(problemChecks);
      void channelOpening.then((channel) => channel.close());
      visits.forEach((visit) => void visit.then(({ connection }) => connection.close()));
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
  const say = () => {
    const signal = writeSignal(current);
    void channel.publish(signal);
  };
  say();
  const repeating = setInterval(say, REPEAT_MS);
  try {
    const silence = () => channel.reaches() ? "moderatorSilent" : "relaysUnreachable";
    const sealedOffer = await within(OFFER_LIMIT_MS, offerArrival, aborted, silence);
    const pair = await openPair(signingKey, invitation.moderatorKey);
    const offerText = await pair.open(sealedOffer, invitation.moderatorKey);
    const offer = readOffer(offerText ?? "");
    const connection = await answerPeerConnection(
        offer?.sdp ?? "", network.createConnection, offer?.turnRelay);
    const sealedAnswer = await pair.seal(connection.answer, ownKey);
    current = { type: "answer", sealedSdp: sealedAnswer };
    say();
    const blocked = () => "directConnectionFailed" as const;
    const opening = within(ANSWER_LIMIT_MS, connection.opened, aborted, blocked);
    return await opening.catch((error: unknown) => {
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

async function openedWithin(connection: OfferingConnection, limit: number): Promise<PeerLink> {
  const timer = setTimeout(connection.close, limit);
  try {
    return await connection.opened;
  } finally {
    clearTimeout(timer);
  }
}

/** The reason is asked for when the limit is reached. */
function within<T>(
  limit: number, awaited: Promise<T>, aborted: AbortSignal, reason: () => ConnectionFailure,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const giveUp = () => {
      clearTimeout(timer);
      const cause = reason();
      const failure = new ConnectionFailed(cause);
      reject(failure);
    };
    const timer = setTimeout(giveUp, limit);
    if (aborted.aborted) {
      giveUp();
    }
    aborted.addEventListener("abort", giveUp, { once: true });
    awaited.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function writeTurnRelayKey(turnRelay: TurnRelay | undefined): string {
  return JSON.stringify(turnRelay ?? null);
}

function canCreate(createConnection: () => RTCPeerConnection): boolean {
  try {
    createConnection().close();
    return true;
  } catch {
    return false;
  }
}

function rethrowUnlessConnectionFailed(error: unknown) {
  if (!(error instanceof ConnectionFailed)) {
    throw error;
  }
}
