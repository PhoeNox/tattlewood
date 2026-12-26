// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { parseArguments } from "./arguments.js";

test("the arguments name the scene, the size of the window and the number of Seats", () => {
  const parsed = parseArguments(["player-vote", "1280x720", "5"]);

  expect(parsed).toEqual({
    scene: "player-vote",
    shown: { viewer: "player", moment: "vote", seatCount: 5 },
    size: { width: 1280, height: 720 },
  });
});

test("there are 8 Seats unless their number is given", () => {
  const { shown } = parseArguments(["moderator-day", "1280x720"]);

  expect(shown.seatCount).toBe(8);
});

test("an unknown scene lists the known ones", () => {
  const parsing = () => parseArguments(["moderator-dusk", "1280x720"]);

  expect(parsing).toThrow(
    "moderator-day, moderator-night, moderator-hands, moderator-vote, moderator-timer, player-day",
  );
});

test.each([
  { fault: "no size", args: ["player-day"] },
  { fault: "a size without a height", args: ["player-day", "1280"] },
  { fault: "no Seat", args: ["player-day", "1280x720", "0"] },
  { fault: "half a Seat", args: ["player-day", "1280x720", "2.5"] },
])("$fault is answered with the usage", ({ args }) => {
  expect(() => parseArguments(args)).toThrow("Usage: npm run scene");
});
