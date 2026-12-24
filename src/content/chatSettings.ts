// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** What the people of a Room may write to each other in this game, as the Moderator has set it. */
export interface ChatSettings {
  readonly public: "none" | "byDay" | "always";
  readonly moderator: "none" | "always";
  readonly players: PlayerChatSettings;
}

export interface PlayerChatSettings {
  readonly between: "nobody" | "neighbours" | "everyone";
  readonly open: "byDay" | "always";
  readonly readBy: "theTwo" | "moderatorToo";
  /** Who sees that two Players write to each other. */
  readonly noticedBy: "nobody" | "everyone";
}

export const defaultChatSettings: ChatSettings = {
  public: "byDay",
  moderator: "always",
  players: {
    between: "everyone", open: "byDay", readBy: "moderatorToo", noticedBy: "nobody",
  },
};
