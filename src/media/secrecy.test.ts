// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { mayHear, mayKnowMicrophone, maySee } from "./secrecy";

const all = { sees: true, hears: true, knowsMicrophone: true };
const none = { sees: false, hears: false, knowsMicrophone: false };
const voice = { ...none, hears: true };
const microphone = { ...none, knowsMicrophone: true };

test.each([
  { place: "sameTable", when: "by day", player: all, moderator: all },
  { place: "sameTable", when: "by night", player: voice, moderator: { ...all, sees: false } },
  { place: "sameTalk", when: "by day", player: all, moderator: all },
  { place: "sameTalk", when: "by night", player: all, moderator: all },
  { place: "outsideTalk", when: "by day", player: microphone, moderator: microphone },
  { place: "outsideTalk", when: "by night", player: none, moderator: microphone },
  {
    place: "awayInTalk", when: "by day",
    player: { ...all, hears: false }, moderator: { ...all, hears: false },
  },
  { place: "awayInTalk", when: "by night", player: none, moderator: microphone },
] as const)("$when at the place $place each gets only what they may", (
  { place, when, player, moderator },
) => {
  const may = (isModerator: boolean) => {
    const receiver = { place, isModerator, camerasHidden: when === "by night" };
    return {
      sees: maySee(receiver),
      hears: mayHear(receiver),
      knowsMicrophone: mayKnowMicrophone(receiver),
    };
  };

  expect(may(false)).toEqual(player);
  expect(may(true)).toEqual(moderator);
});
