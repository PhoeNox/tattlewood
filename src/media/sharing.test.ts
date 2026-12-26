// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { sharedWith } from "./sharing";

const sound = { id: "voice" } as MediaStream;
const picture = { id: "picture" } as MediaStream;
const size = { width: 240, height: 180, frameRate: 15, maxBitrate: 130_000 };
const byDay = { camerasHidden: false };
const byNight = { camerasHidden: true };
const player = { isModerator: false };
const moderator = { isModerator: true };
const table = { place: "sameTable" } as const;
const talk = { place: "sameTalk" } as const;
const outside = { place: "outsideTalk" } as const;

test.each([
  {
    to: "a Player at the table", when: "by day",
    receiver: { ...table, ...player, ...byDay },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "the Moderator at the table", when: "by day",
    receiver: { ...table, ...moderator, ...byDay },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "a Player at the table", when: "by night",
    receiver: { ...table, ...player, ...byNight },
    sent: { sound }, speaking: true, microphoneOn: undefined,
  },
  {
    to: "the Moderator at the table", when: "by night",
    receiver: { ...table, ...moderator, ...byNight },
    sent: { sound }, speaking: true, microphoneOn: true,
  },
  {
    to: "a Player in the same talk", when: "by day",
    receiver: { ...talk, ...player, ...byDay },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "the Moderator in the same talk", when: "by day",
    receiver: { ...talk, ...moderator, ...byDay },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "a Player in the same talk", when: "by night",
    receiver: { ...talk, ...player, ...byNight },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "the Moderator in the same talk", when: "by night",
    receiver: { ...talk, ...moderator, ...byNight },
    sent: { sound, picture }, speaking: true, microphoneOn: true,
  },
  {
    to: "a Player outside the talk", when: "by day",
    receiver: { ...outside, ...player, ...byDay },
    sent: {}, speaking: false, microphoneOn: true,
  },
  {
    to: "the Moderator outside the talk", when: "by day",
    receiver: { ...outside, ...moderator, ...byDay },
    sent: {}, speaking: false, microphoneOn: true,
  },
  {
    to: "a Player outside the talk", when: "by night",
    receiver: { ...outside, ...player, ...byNight },
    sent: {}, speaking: false, microphoneOn: undefined,
  },
  {
    to: "the Moderator outside the talk", when: "by night",
    receiver: { ...outside, ...moderator, ...byNight },
    sent: {}, speaking: false, microphoneOn: true,
  },
])("$when, $to gets of a speaking person only what they may", ({ receiver, sent, speaking, microphoneOn }) => {
  const own = { sound, picture, speaking: true, size };

  const shared = sharedWith(own, receiver);

  const sendsPicture = "picture" in sent;
  const { camerasHidden } = receiver;
  const status = { microphoneOn, sendsPicture, speaking, camerasHidden };
  expect(shared).toEqual({ sent, size, status });
});

test.each([
  {
    to: "a Player at the table", when: "by day",
    receiver: { ...table, ...player, ...byDay },
    microphoneOn: false,
  },
  {
    to: "the Moderator at the table", when: "by day",
    receiver: { ...table, ...moderator, ...byDay },
    microphoneOn: false,
  },
  {
    to: "a Player at the table", when: "by night",
    receiver: { ...table, ...player, ...byNight },
    microphoneOn: undefined,
  },
  {
    to: "the Moderator at the table", when: "by night",
    receiver: { ...table, ...moderator, ...byNight },
    microphoneOn: false,
  },
  {
    to: "a Player in the same talk", when: "by night",
    receiver: { ...talk, ...player, ...byNight },
    microphoneOn: false,
  },
])("$when, $to gets nothing of a person with everything off", ({ receiver, microphoneOn }) => {
  const own = { speaking: false, size };

  const shared = sharedWith(own, receiver);

  const { camerasHidden } = receiver;
  const status = { microphoneOn, sendsPicture: false, speaking: false, camerasHidden };
  expect(shared).toEqual({ sent: {}, size, status });
});
