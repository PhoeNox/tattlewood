// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { get } from "svelte/store";
import type { JoinedRoom, PeerLink } from "../connection/room";
import { silence, type InMemoryMedia } from "../media/inMemoryMedia.fixtures";
import { theModerator } from "../table/person";
import type { TalkAction } from "../talk/talkAction";
import { tableOf, turnOn, type Person } from "./mediaTable.fixtures";
import { readModeratorMessage, type ModeratorMessage } from "./messages";
import { everythingDelivered } from "./sessions.fixtures";

/** The Seat of a Player, or the id of the Moderator. */
export function seatOf(person: Person) {
  if (!("view" in person)) return theModerator;
  const view = get(person.view);
  if (view === undefined) throw new Error("no Seat yet");
  return view.ownSeat;
}

export async function talk(person: Person, action: TalkAction) {
  person.talk(action);
  await everythingDelivered();
}

export function ask(asking: Person, asked: Person) {
  return talk(asking, { type: "ask", to: seatOf(asked) });
}

export function answer(asked: Person, asking: Person, accepted: boolean) {
  return talk(asked, { type: "answer", from: seatOf(asking), accepted });
}

export async function beginTalk(asking: Person, asked: Person) {
  await ask(asking, asked);
  await answer(asked, asking, true);
}

/** Everyone has microphone and Camera on, in the order Moderator, Anna, Ben, Clara. */
export async function tableWithEverythingOn() {
  const table = await tableOf("Anna", "Ben", "Clara");
  const { moderator, players, media } = table;
  for (const person of [moderator, ...players]) await turnOn(person, "camera", "microphone");
  const [anna, ben, clara] = players;
  const [moderators, annas, bens, claras] = media.cameras.map(({ picture }, index) =>
    ({ sound: media.microphones[index].sound, picture }));
  return { ...table, anna, ben, clara, sent: { moderators, annas, bens, claras } };
}

export const nothing = { sound: undefined, picture: undefined };

/** Sound and picture that arrive at this person, whatever their page makes of it. */
export function arrivingAt(media: InMemoryMedia, at: string, from: string) {
  const arriving = media.arriving(at, from);
  return { sound: arriving?.sound, picture: arriving?.picture };
}

/** Where the others sit whom this person hears, and whose frame is lit; the Moderator has no Seat. */
export function speakersFor(person: Person) {
  const others = get(person.mesh.others);
  const seats = (chosen: typeof others) => chosen.map(({ presence }) => presence.seat);
  return {
    heard: seats(others.filter(({ sound }) => sound !== undefined && sound !== silence)),
    lit: seats(others.filter(({ status }) => status?.speaking === true)),
  };
}

/** The talks that this person may know of. */
export function peopleTalking(person: Person) {
  return get(person.talks).running?.map(({ people }) => people);
}

/** A game connection over which the test can keep messages of these kinds back for a while. */
export function withheld(room: JoinedRoom, ...types: ModeratorMessage["type"][]) {
  let held: (() => void)[] | undefined;
  const connect = async () => {
    const link = await room.connect();
    const onMessage: PeerLink["onMessage"] = (listener) => link.onMessage((text) => {
      const type = readModeratorMessage(text)?.type;
      if (held !== undefined && type !== undefined && types.includes(type)) {
        held.push(() => listener(text));
      } else {
        listener(text);
      }
    });
    return { ...link, onMessage };
  };
  const hold = () => {
    held = [];
  };
  const letThrough = async () => {
    held?.forEach((deliver) => deliver());
    held = undefined;
    await everythingDelivered();
  };
  return { room: { ...room, connect }, hold, letThrough };
}
