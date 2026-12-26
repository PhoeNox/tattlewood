// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { writable } from "svelte/store";
import { browserStorage } from "../../browserStorage";
import { readTurnRelay, type TurnRelay } from "../../connection/turnRelay";
import { parseJson } from "../../json";
import type { Writable } from "../../session/readable";

const storageKey = "tattlewood.turnRelay";

const setting = writable<TurnRelay | undefined>(undefined, (set) => {
  const follow = () => {
    const remembered = rememberedTurnRelay();
    set(remembered);
  };
  follow();
  return browserStorage.onChangeElsewhere(storageKey, follow);
});

/**
 * The TURN relay the Moderator has entered, in this tab or another one; the browser remembers it.
 */
export const turnRelaySetting: Writable<TurnRelay | undefined> = {
  subscribe: setting.subscribe,
  set: (turnRelay) => {
    rememberTurnRelay(turnRelay);
    setting.set(turnRelay);
  },
};

function rememberedTurnRelay(): TurnRelay | undefined {
  const remembered = parseJson(browserStorage.read(storageKey) ?? "");
  return readTurnRelay(remembered);
}

function rememberTurnRelay(turnRelay: TurnRelay | undefined) {
  if (turnRelay === undefined) {
    browserStorage.remove(storageKey);
  } else {
    const text = JSON.stringify(turnRelay);
    browserStorage.write(storageKey, text);
  }
}
