// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { ConnectionFailed, type JoinedRoom, type PeerLink } from "../connection/room";
import { writeMessage } from "./messages";
import { writable, type Readable } from "./readable";

/** While "unreachable" the attempts to connect go on. */
export type PlayerState = "connecting" | "waiting" | "unreachable";

export interface PlayerSession {
  readonly state: Readable<PlayerState>;
  readonly close: () => void;
}

export const ATTEMPT_PAUSE_MS = 3_000;

export function openPlayerSession(room: JoinedRoom, playerName: string): PlayerSession {
  const state = writable<PlayerState>("connecting");
  let link: PeerLink | undefined;
  let open = true;

  async function stayConnected() {
    while (open) {
      try {
        link = await room.connect();
        await useLink(link);
        state.set("connecting");
      } catch (error) {
        if (!(error instanceof ConnectionFailed)) {
          throw error;
        }
        state.set("unreachable");
        await pauseBetweenAttempts();
      }
    }
  }

  async function useLink(link: PeerLink) {
    if (!open) {
      link.close();
      return;
    }
    const hello = writeMessage({ type: "hello", playerName });
    link.send(hello);
    state.set("waiting");
    await link.closed;
  }

  void stayConnected();

  return {
    state,
    close: () => {
      open = false;
      room.close();
      link?.close();
    },
  };
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pauseBetweenAttempts(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ATTEMPT_PAUSE_MS));
}
