// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { expect, test } from "vitest";
import { inMemoryRoom } from "../../connection/inMemoryRoom.fixtures";
import type { HostedRoom, RoomProblem } from "../../connection/room";
import RoomProblems from "./RoomProblems.svelte";

test("the Moderator is told what keeps Players from joining and what to do, until it is solved", () => {
  let tell: (problems: readonly RoomProblem[]) => void = () => {};
  const room: HostedRoom = {
    ...inMemoryRoom().host(),
    onProblems: (listener) => {
      tell = listener;
      listener(["noDirectConnections"]);
    },
  };
  render(RoomProblems, { room });
  const alert = () => screen.getByRole("alert");
  expect(alert()).toHaveTextContent(/cannot open direct connections.*another browser/);

  tell(["relaysUnreachable", "noDirectConnections"]);
  flushSync();
  expect(alert()).toHaveTextContent(/cannot reach any of the relays.*clock/);
  expect(alert()).toHaveTextContent(/direct connections/);

  tell([]);
  flushSync();
  expect(screen.queryByRole("alert")).toBeNull();
});
