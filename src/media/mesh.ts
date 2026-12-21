// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../session/allowance";
import type { Clock } from "../session/clock";
import { writable, type Readable } from "../session/readable";
import { STATUS_LIMIT } from "./calmStatus";
import { openCameraSwitch, type CameraState } from "./cameraSwitch";
import type { LinkRole, MediaAdapters } from "./mediaLink";
import type { Presence, PresenceId, Roster } from "./presence";
import { rosterChanges, takesPart } from "./rosterChanges";
import { openSteadyLink, type LinkMedia, type SharedMedia, type SteadyLink } from "./steadyLink";

/** What this page has of itself. */
export interface OwnMedia extends CameraState {
  /** Whoever does not can turn nothing on. */
  readonly takesPart: boolean;
}

/** What this page has of another Presence. */
export interface OtherMedia extends LinkMedia {
  readonly presence: Presence;
}

/** Connects this page directly with everyone else who takes part in Cameras and voices. */
export interface MediaMesh {
  readonly own: Readable<OwnMedia>;
  readonly others: Readable<readonly OtherMedia[]>;
  /** Asks the browser for the device, or releases it. */
  readonly turnCamera: (on: boolean) => void;
}

/** What the mesh needs of the session, in the Moderator's browser as in that of a Player. */
export interface MeshTable {
  readonly roster: Readable<Roster>;
  readonly sendSignal: (to: PresenceId, signal: string) => void;
  readonly onSignal: (listener: (from: PresenceId, signal: string) => void) => void;
}

/**
 * How often one Presence may have this page answer it. An honest one offers every 10 s at most, and
 * each answer opens a connection, of which a browser has only so many.
 */
export const ANSWER_LIMIT: Limit = { uses: 3, milliseconds: 10_000 };

interface Neighbour {
  readonly link: SteadyLink;
  media: OtherMedia;
}

export function openMediaMesh(
  self: PresenceId, table: MeshTable, media: MediaAdapters, clock: Clock,
): MediaMesh & { readonly close: () => void } {
  const camera = openCameraSwitch(media.devices.openCamera);
  let cameraState: CameraState = { camera: "off" };
  let isPresent = false;
  const own = writable<OwnMedia>({ takesPart: isPresent, ...cameraState });
  const others = writable<readonly OtherMedia[]>([]);
  const neighbours = new Map<PresenceId, Neighbour>();
  const mayAnswer = allowance(clock, ANSWER_LIMIT);
  const mayChangeStatus = allowance(clock, STATUS_LIMIT);
  let turnRelay: Roster["turnRelay"];
  let lastAttempt = 0;

  function follow(roster: Roster) {
    turnRelay = roster.turnRelay;
    const linked = [...neighbours.values()].map((neighbour) => neighbour.media.presence);
    const { open, close } = rosterChanges(self, roster, linked);
    close.forEach(leave);
    open.forEach(({ to, role }) => meet(to, role));
    show();
    isPresent = takesPart(self, roster);
    if (!isPresent) camera.turn(false);
    showOwn();
  }

  function followCamera(next: CameraState) {
    cameraState = next;
    const shared = sharedNow();
    neighbours.forEach(({ link }) => link.share(shared));
    showOwn();
  }

  function sharedNow(): SharedMedia {
    const { picture } = cameraState;
    return { sent: { picture }, status: { cameraOn: picture !== undefined } };
  }

  function showOwn() {
    own.set({ takesPart: isPresent, ...cameraState });
  }

  function meet(presence: Presence, role: LinkRole) {
    const link = openSteadyLink({
      role,
      shared: sharedNow(),
      send: (signal) => table.sendSignal(presence.id, signal),
      connect: (signals) => media.connect(role, signals, turnRelay),
      mayAnswer: () => mayAnswer(presence.id),
      mayChangeStatus: () => mayChangeStatus(presence.id),
      nextAttempt: () => (lastAttempt += 1),
      clock,
    });
    const neighbour: Neighbour = { link, media: { presence, connection: "connecting" } };
    neighbours.set(presence.id, neighbour);
    link.media.subscribe((linkMedia) => {
      neighbour.media = { presence, ...linkMedia };
      show();
    });
  }

  function leave(id: PresenceId) {
    neighbours.get(id)?.link.close();
    neighbours.delete(id);
  }

  function show() {
    const shown = [...neighbours.values()].map((neighbour) => neighbour.media);
    others.set(shown);
  }

  table.onSignal((from, signal) => neighbours.get(from)?.link.receive(signal));
  camera.state.subscribe(followCamera);
  const stopFollowing = table.roster.subscribe(follow);

  return {
    own,
    others,
    turnCamera: (on) => {
      if (isPresent) camera.turn(on);
    },
    close: () => {
      stopFollowing();
      follow({ presences: [] });
    },
  };
}
