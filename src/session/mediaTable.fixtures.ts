// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import { islandPair } from "../content/testing/islandContent";
import { inMemoryRoom } from "../connection/inMemoryRoom.fixtures";
import type { JoinedRoom, PeerLink } from "../connection/room";
import { inMemoryMedia, type InMemoryNetwork } from "../media/inMemoryMedia.fixtures";
import type { ConnectMedia, MediaLink } from "../media/mediaLink";
import type { OtherMedia } from "../media/mesh";
import { everythingDelivered, fakeClock } from "../shared/fakeClock.fixtures";
import type { SeatId } from "../table/game";
import type { ModeratorSession } from "./moderatorSession";
import type { PlayerSession } from "./playerSession";
import {
  emptyGameStorage, emptyPlayerStorage, moderatorName, moderatorOf, playerOf,
} from "./sessions.fixtures";

export type Person = ModeratorSession | PlayerSession;

/** One clock and one network for everyone, as at a real table. */
export async function tableOf(...names: string[]) {
  const room = inMemoryRoom();
  const media = inMemoryMedia();
  const clock = fakeClock();
  const gameStorage = emptyGameStorage();
  const host = () => moderatorOf(room.host(), gameStorage, clock, media);
  const join = (name: string, storage = emptyPlayerStorage()) =>
    playerOf(room.join(), name, storage, clock, media);
  const pass = async (milliseconds: number) => {
    await everythingDelivered();
    clock.advance(milliseconds);
    await everythingDelivered();
  };
  const moderator = host();
  const storages = names.map(() => emptyPlayerStorage());
  const players = names.map((name, index) => join(name, storages[index]));
  await everythingDelivered();
  await admitEveryone(moderator);
  return { room, media, clock, gameStorage, host, join, pass, moderator, storages, players };
}

export async function admitEveryone(moderator: ModeratorSession) {
  get(moderator.arrivals).forEach((arrival) => moderator.admit(arrival.id));
  await everythingDelivered();
}

export async function act(
  moderator: ModeratorSession, ...actions: Parameters<ModeratorSession["act"]>
) {
  moderator.act(...actions);
  await everythingDelivered();
}

export async function showRoles(moderator: ModeratorSession) {
  await act(moderator, { type: "chooseGame", ...islandPair() });
  await act(moderator, { type: "dealRoles", roles: ["net-mender", "lantern-thief"] });
  await act(moderator, { type: "showRoles" });
}

/** Whoever has no Seat is the Moderator. */
export function nameAt(seat: SeatId | undefined, moderator: ModeratorSession): string {
  const { seats } = get(moderator.game);
  return seat === undefined
    ? moderatorName
    : seats.find((other) => other.id === seat)?.playerName ?? seat;
}

/** A network that gives whoever uses it what the test makes of each of their links. */
export function withEachLink(
  media: InMemoryNetwork, wrap: (link: MediaLink) => MediaLink,
): InMemoryNetwork {
  const adaptersOf: InMemoryNetwork["adaptersOf"] = (person) => {
    const adapters = media.adaptersOf(person);
    const connect: ConnectMedia = (...options) => {
      const link = adapters.connect(...options);
      return wrap(link);
    };
    return { ...adapters, connect };
  };
  return { adaptersOf };
}

/** Hands the links of whoever uses the network to the test, which can say anything over them. */
export function withLinksOf(media: InMemoryNetwork) {
  const links: MediaLink[] = [];
  const network = withEachLink(media, (link) => {
    links.push(link);
    return link;
  });
  return { links, network };
}

/** The browser of a Player that was changed to go on after its Seat is gone. */
export function neverDismissed(room: JoinedRoom): JoinedRoom {
  const connect = async () => {
    const link = await room.connect();
    let isDismissed = false;
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      isDismissed ||= text.includes("seatDeleted");
      if (!isDismissed) listener(text);
    });
    return { ...link, onMessage };
  };
  return { ...room, connect };
}

/** What a person has of another one: how far the connection is, what is shown and heard. */
function stateOf({ connection, picture, sound, status }: OtherMedia) {
  const microphoneOn = status?.microphoneOn;
  const microphone = microphoneOn === undefined ? "?" : microphoneOn ? "on" : "off";
  const shown = `picture ${picture?.id ?? "none"}, voice ${sound?.id ?? "none"}`;
  return `${connection}, ${shown}, microphone ${microphone}`;
}

/** Every state each other person was in for this one, one after another, from now on. */
export function watching(person: Person, moderator: ModeratorSession) {
  const history: Record<string, string[]> = {};
  person.mesh.others.subscribe((others) => {
    for (const other of others) {
      const name = nameAt(other.presence.seat, moderator);
      const states = (history[name] ??= []);
      const state = stateOf(other);
      if (states.at(-1) !== state) states.push(state);
    }
  });
  return history;
}

/** The state each other person is in now, by name. */
export function seenBy(person: Person, moderator: ModeratorSession) {
  return Object.fromEntries(get(person.mesh.others).map((other) =>
    [nameAt(other.presence.seat, moderator), stateOf(other)]));
}

export async function turnOn(person: Person, ...devices: ("camera" | "microphone")[]) {
  if (devices.includes("camera")) person.mesh.turnCamera(true);
  if (devices.includes("microphone")) person.mesh.turnMicrophone(true);
  await everythingDelivered();
}

/** A Player whose game connection the test can cut and let through again. */
export function cuttable(room: JoinedRoom) {
  let cut = () => {};
  let letThrough = () => {};
  let passable = Promise.resolve();
  const connect = async () => {
    await passable;
    const link = await room.connect();
    cut = () => {
      passable = new Promise((resolve) => (letThrough = resolve));
      link.close();
    };
    return link;
  };
  return { room: { ...room, connect }, cut: () => cut(), letThrough: () => letThrough() };
}
