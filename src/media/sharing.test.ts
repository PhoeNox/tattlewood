// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { sharedWith } from "./sharing";

const sound = { id: "voice" } as MediaStream;
const picture = { id: "picture" } as MediaStream;
const size = { width: 240, height: 180, maxBitrate: 130_000 };
const byDay = { camerasHidden: false };
const byNight = { camerasHidden: true };
const player = { isModerator: false };
const moderator = { isModerator: true };

test.each([
  { to: "a Player", when: "by day", receiver: { ...player, ...byDay }, sent: { sound, picture }, microphoneOn: true },
  { to: "the Moderator", when: "by day", receiver: { ...moderator, ...byDay }, sent: { sound, picture }, microphoneOn: true },
  { to: "a Player", when: "by night", receiver: { ...player, ...byNight }, sent: { sound }, microphoneOn: undefined },
  { to: "the Moderator", when: "by night", receiver: { ...moderator, ...byNight }, sent: { sound }, microphoneOn: true },
])("at the table $when, $to gets of a speaking person only what they may", ({ receiver, sent, microphoneOn }) => {
  const own = { sound, picture, speaking: true, size };

  const shared = sharedWith(own, receiver);

  const sendsPicture = "picture" in sent;
  const { camerasHidden } = receiver;
  const status = { microphoneOn, sendsPicture, speaking: true, camerasHidden };
  expect(shared).toEqual({ sent, size, status });
});

test.each([
  { to: "a Player", when: "by day", receiver: { ...player, ...byDay }, microphoneOn: false },
  { to: "the Moderator", when: "by day", receiver: { ...moderator, ...byDay }, microphoneOn: false },
  { to: "a Player", when: "by night", receiver: { ...player, ...byNight }, microphoneOn: undefined },
  { to: "the Moderator", when: "by night", receiver: { ...moderator, ...byNight }, microphoneOn: false },
])("at the table $when, $to gets nothing of a person with everything off", ({ receiver, microphoneOn }) => {
  const own = { speaking: false, size };

  const shared = sharedWith(own, receiver);

  const { camerasHidden } = receiver;
  const status = { microphoneOn, sendsPicture: false, speaking: false, camerasHidden };
  expect(shared).toEqual({ sent: {}, size, status });
});
