// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const ROOM_LOCK = "tattlewood.room";

/**
 * Lets only one tab of a browser host the stored Room. A tab that finds the Room
 * busy waits and gets it once the other tab lets go or is closed.
 * Every tab gets the Room without Web Locks, as on a page served over plain http, and
 * when the browser refuses them, as with blocked site data.
 * Returns the function that lets go, or stops waiting.
 */
export function claimRoom(
  locks: LockManager | undefined,
  ongranted: () => void,
  onbusy: () => void,
): () => void {
  let letGo = () => {};
  let isLetGo = false;
  let isAnswered = false;
  const hold = () => isLetGo
    ? undefined
    : new Promise<void>((resolve) => {
      letGo = resolve;
      ongranted();
    });
  if (locks === undefined) {
    queueMicrotask(() => void hold());
  } else {
    const claim = locks.request(ROOM_LOCK, { ifAvailable: true }, (lock) => {
      isAnswered = true;
      if (lock !== null) return hold();
      if (isLetGo) return;
      onbusy();
      return locks.request(ROOM_LOCK, hold);
    });
    claim.catch((error: unknown) => {
      if (isAnswered) throw error;
      void hold();
    });
  }
  return () => {
    isLetGo = true;
    letGo();
  };
}
