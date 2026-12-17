// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, test } from "vitest";
import { fakeLocks } from "./fakeLocks.fixtures";
import { claimRoom } from "./roomClaim";

const settled = () => new Promise((resolve) => setTimeout(resolve, 10));

test("without Web Locks every tab gets the Room", async () => {
  const seen: string[] = [];
  claimRoom(undefined, () => seen.push("granted"), () => seen.push("busy"));
  claimRoom(undefined, () => seen.push("granted"), () => seen.push("busy"));
  await settled();

  expect(seen).toEqual(["granted", "granted"]);
});

test("a browser that refuses Web Locks, as with blocked site data, gets the Room", async () => {
  const refusal = new DOMException("Access is denied", "SecurityError");
  const locks = { request: () => Promise.reject(refusal) } as unknown as LockManager;
  const seen: string[] = [];
  claimRoom(locks, () => seen.push("granted"), () => seen.push("busy"));
  const release = claimRoom(locks, () => seen.push("too late"), () => seen.push("busy"));
  release();
  await settled();

  expect(seen).toEqual(["granted"]);
});

describe.each([
  { kind: "the locks of the runtime", locksOf: () => navigator.locks },
  { kind: "the fake locks", locksOf: fakeLocks },
])("with $kind", ({ locksOf }) => {
  const locks = locksOf();

  function tab() {
    const seen: string[] = [];
    const release = claimRoom(
      locks,
      () => seen.push("granted"),
      () => seen.push("busy"),
    );
    return { seen, release };
  }

  test("the first tab gets the Room, a second waits until the first lets go", async () => {
    const first = tab();
    await settled();
    const second = tab();
    await settled();

    expect(first.seen).toEqual(["granted"]);
    expect(second.seen).toEqual(["busy"]);

    first.release();
    await settled();

    expect(second.seen).toEqual(["busy", "granted"]);
    second.release();
  });

  test("a tab that stops waiting never gets the Room", async () => {
    const first = tab();
    await settled();
    const second = tab();
    await settled();

    second.release();
    first.release();
    await settled();
    const third = tab();
    await settled();

    expect(second.seen).toEqual(["busy"]);
    expect(third.seen).toEqual(["granted"]);
    third.release();
  });
});
