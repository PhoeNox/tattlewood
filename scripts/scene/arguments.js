// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

const viewers = ["moderator", "player"];
const moments = ["day", "night", "hands", "vote", "timer"];
const scenes = viewers.flatMap((viewer) => moments.map((moment) => `${viewer}-${moment}`));

const usage = `Usage: npm run scene -- <scene> <width>x<height> [seats, 8 unless given]
Scenes: ${scenes.join(", ")}`;

export function parseArguments([scene, size = "", seats = "8"]) {
  const [, width, height] = /^(\d+)x(\d+)$/.exec(size)?.map(Number) ?? [];
  const seatCount = Number(seats);
  if (!scenes.includes(scene)) {
    throw new Error(`Unknown scene "${scene}".\n${usage}`);
  }
  if (width === undefined || !Number.isInteger(seatCount) || seatCount < 1) {
    throw new Error(usage);
  }
  const [viewer, moment] = scene.split("-");
  return { scene, shown: { viewer, moment, seatCount }, size: { width, height } };
}
