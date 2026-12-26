// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** In minutes and seconds; the last of them is the one that has not passed yet. */
export function timeLeftText(milliseconds: number): string {
  const secondsLeft = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}
