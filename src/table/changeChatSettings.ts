// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ChatSettings } from "../content/chatSettings";
import type { Game } from "./game";

export type ChangeChatSettings = { type: "changeChatSettings"; settings: ChatSettings };

export function changeChatSettings(game: Game, { settings }: ChangeChatSettings): Game {
  return { ...game, chatSettings: settings };
}
