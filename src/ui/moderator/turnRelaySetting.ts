// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { browserStorage } from "../../browserStorage";
import { readTurnRelay, type TurnRelay } from "../../connection/turnRelay";
import { parseJson } from "../../json";

const storageKey = "tattlewood.turnRelay";

export function rememberedTurnRelay(): TurnRelay | undefined {
  const remembered = parseJson(browserStorage.read(storageKey) ?? "");
  return readTurnRelay(remembered);
}

export function rememberTurnRelay(turnRelay: TurnRelay | undefined) {
  if (turnRelay === undefined) {
    browserStorage.remove(storageKey);
  } else {
    const text = JSON.stringify(turnRelay);
    browserStorage.write(storageKey, text);
  }
}
