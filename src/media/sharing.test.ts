// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { sharedWith } from "./sharing";

const sound = { id: "voice" } as MediaStream;
const picture = { id: "picture" } as MediaStream;
const size = { width: 240, height: 180, frameRate: 15, maxBitrate: 130_000 };
const byDay = { camerasHidden: false, isModerator: false };
const byNight = { camerasHidden: true, isModerator: false };

test.each([
  {
    to: "a Player at the table", when: "by day",
    receiver: { place: "sameTable", ...byDay },
    sent: { sound, picture }, status: { microphoneOn: true, sendsPicture: true, speaking: true },
  },
  {
    to: "a Player at the table", when: "by night",
    receiver: { place: "sameTable", ...byNight },
    sent: { sound }, status: { sendsPicture: false, speaking: true },
  },
  {
    to: "a Player outside the talk", when: "by day",
    receiver: { place: "outsideTalk", ...byDay },
    sent: {}, status: { microphoneOn: true, sendsPicture: false, speaking: false },
  },
] as const)("$when, $to is sent and told of a speaking person only what they may know", ({ receiver, sent, status }) => {
  const own = { sound, picture, speaking: true, size };

  const shared = sharedWith(own, receiver);

  const { camerasHidden } = receiver;
  expect(shared).toEqual({ sent, size, status: { ...status, camerasHidden } });
});

test("of a person with everything off nothing is sent, and the microphone is told to be off", () => {
  const own = { speaking: false, size };

  const shared = sharedWith(own, { place: "sameTable", ...byDay });

  const status = {
    microphoneOn: false, sendsPicture: false, speaking: false, camerasHidden: false,
  };
  expect(shared).toEqual({ sent: {}, size, status });
});
