// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { MediaStatus } from "../../media/mediaLink";
import type { OtherMedia, OwnMedia } from "../../media/mesh";
import { theModerator, type PersonId } from "../../table/person";
import { frameMedia, type FrameMedia, type FramePlace } from "./frameMedia";

const picture = { id: "picture" } as MediaStream;
const [anna, ben] = ["s1", "s2"];

const nobody: ReadonlySet<PersonId> = new Set();
const byDay: FramePlace = { at: "table", camerasHidden: false, away: nobody };
const byNight: FramePlace = { at: "table", camerasHidden: true, away: nobody };
const everyone: ReadonlySet<PersonId> = new Set([anna, ben, theModerator]);
const awayByDay: FramePlace = { at: "table", camerasHidden: false, away: everyone };
const awayByNight: FramePlace = { at: "table", camerasHidden: true, away: everyone };
const inTalk: FramePlace = { at: "talk", separatedFrom: [] };

const ownLoud: OwnMedia = {
  takesPart: true, replaced: false, microphone: "on", camera: "on", speaking: true, picture,
};
const loud: MediaStatus = {
  microphoneOn: true, sendsPicture: true, speaking: true, camerasHidden: false,
};
const silent: MediaStatus = { ...loud, microphoneOn: false, speaking: false };

function frame(shown: Partial<FrameMedia>): FrameMedia {
  return {
    mirrored: false, away: false, disconnected: false, connecting: false, microphoneOff: false,
    speaking: false, unseen: false, ...shown,
  };
}

/** What Ben's frame shows to this person, for whom the mesh always has a picture of him. */
function frameOfBen(viewer: PersonId, place: FramePlace, media: Partial<OtherMedia>): FrameMedia {
  const presence = { id: "page of Ben", seat: ben };
  const others: OtherMedia[] = [{ presence, connection: "connected", picture, ...media }];
  return frameMedia(ben, { viewer, own: ownLoud, others }, place);
}

test.each([
  {
    when: "by day at the table", place: byDay, viewer: anna,
    speaking: { picture, speaking: true }, muted: { picture, microphoneOff: true },
  },
  {
    when: "by day at the table", place: byDay, viewer: theModerator,
    speaking: { picture, speaking: true }, muted: { picture, microphoneOff: true },
  },
  {
    when: "by night at the table", place: byNight, viewer: anna,
    speaking: { speaking: true }, muted: {},
  },
  {
    when: "by night at the table", place: byNight, viewer: theModerator,
    speaking: { speaking: true }, muted: { microphoneOff: true },
  },
  {
    when: "away by day", place: awayByDay, viewer: anna,
    speaking: { away: true }, muted: { away: true, microphoneOff: true },
  },
  {
    when: "away by day", place: awayByDay, viewer: theModerator,
    speaking: { away: true }, muted: { away: true, microphoneOff: true },
  },
  {
    when: "away by night", place: awayByNight, viewer: theModerator,
    speaking: { away: true }, muted: { away: true, microphoneOff: true },
  },
  {
    when: "in the same talk", place: inTalk, viewer: anna,
    speaking: { picture, speaking: true }, muted: { picture, microphoneOff: true },
  },
  {
    when: "in the same talk", place: inTalk, viewer: theModerator,
    speaking: { picture, speaking: true }, muted: { picture, microphoneOff: true },
  },
])("$when the frame of someone else shows to $viewer only what they may see", ({ place, viewer, speaking, muted }) => {
  expect(frameOfBen(viewer, place, { status: loud })).toEqual(frame(speaking));
  expect(frameOfBen(viewer, place, { status: silent })).toEqual(frame(muted));
});

/** What this person sees of themselves. */
function ownFrame(viewer: PersonId, place: FramePlace, media: Partial<OwnMedia> = {}): FrameMedia {
  return frameMedia(viewer, { viewer, own: { ...ownLoud, ...media }, others: [] }, place);
}

const pictureHidden = { picture: undefined };

test.each([
  {
    when: "by day at the table", place: byDay, viewer: anna,
    media: {}, shown: { picture, speaking: true },
  },
  {
    when: "by day at the table", place: byDay, viewer: theModerator,
    media: {}, shown: { picture, speaking: true },
  },
  {
    when: "by night at the table", place: byNight, viewer: anna,
    media: pictureHidden, shown: { speaking: true, unseen: true },
  },
  {
    when: "by night at the table", place: byNight, viewer: theModerator,
    media: pictureHidden, shown: { speaking: true, unseen: true },
  },
  {
    when: "by night at the table, whose Camera is seen in a talk", place: byNight, viewer: anna,
    media: {}, shown: { speaking: true, unseen: true },
  },
  {
    when: "by night at the table, without a Camera", place: byNight, viewer: anna,
    media: { camera: "off", picture: undefined }, shown: { speaking: true },
  },
  { when: "away by day", place: awayByDay, viewer: anna, media: {}, shown: { away: true } },
  {
    when: "away by night", place: awayByNight, viewer: theModerator,
    media: {}, shown: { away: true },
  },
  {
    when: "in the own talk", place: inTalk, viewer: anna,
    media: {}, shown: { picture, speaking: true },
  },
  {
    when: "in the own talk", place: inTalk, viewer: theModerator,
    media: {}, shown: { picture, speaking: true },
  },
] as const)("$when $viewer sees themselves as in a mirror, and is told when nobody sees the Camera", ({ place, viewer, media, shown }) => {
  expect(ownFrame(viewer, place, media)).toEqual(frame({ mirrored: true, ...shown }));
});

test.each([
  { when: "by day", place: byDay, viewer: anna, microphoneOff: true },
  { when: "by night", place: byNight, viewer: anna, microphoneOff: false },
  { when: "by night", place: byNight, viewer: theModerator, microphoneOff: true },
  { when: "in the own talk", place: inTalk, viewer: anna, microphoneOff: true },
])("$when the own microphone that is not on is marked for $viewer: $microphoneOff", ({ place, viewer, microphoneOff }) => {
  expect(ownFrame(viewer, place, { microphone: "off" })).toMatchObject({ microphoneOff });
  expect(ownFrame(viewer, place, { microphone: "starting" })).toMatchObject({ microphoneOff });
});

test("whoever does not take part has no microphone that could be off", () => {
  const media = { takesPart: false, microphone: "off" } as const;

  expect(ownFrame(anna, byDay, media)).toMatchObject({ microphoneOff: false });
});

test.each([
  {
    state: "the first attempt runs",
    media: { connection: "connecting" },
    atTable: { disconnected: true }, inTheTalk: { connecting: true },
  },
  {
    state: "a later attempt runs",
    media: { connection: "connecting", isRetry: true },
    atTable: { disconnected: true }, inTheTalk: { disconnected: true },
  },
  {
    state: "the attempt failed",
    media: { connection: "failed" },
    atTable: { disconnected: true }, inTheTalk: { disconnected: true },
  },
  { state: "nothing is told yet", media: { connection: "connected" }, atTable: {}, inTheTalk: {} },
] as const)("while $state, only a talk tells the first attempt from a missing connection", ({ media, atTable, inTheTalk }) => {
  const withoutPicture = { picture: undefined, ...media };

  expect(frameOfBen(anna, byDay, withoutPicture)).toEqual(frame(atTable));
  expect(frameOfBen(anna, byNight, withoutPicture)).toEqual(frame(atTable));
  expect(frameOfBen(anna, awayByDay, withoutPicture)).toEqual(frame({ away: true, ...atTable }));
  expect(frameOfBen(anna, inTalk, withoutPicture)).toEqual(frame(inTheTalk));
});

test("whoever is separated from the viewer stays without picture and voice, also once connected again", () => {
  const separated: FramePlace = { at: "talk", separatedFrom: [ben] };
  const nothing = frame({ disconnected: true });

  expect(frameOfBen(anna, separated, { status: loud })).toEqual(nothing);
  expect(frameOfBen(anna, separated, { status: silent })).toEqual(nothing);
  expect(frameOfBen(anna, separated, { connection: "connecting" })).toEqual(nothing);
});

test("each frame is of its own person, the Moderator's included, and empty for whoever is absent", () => {
  const moderators = { id: "moderator's" } as MediaStream;
  const others: OtherMedia[] = [
    { presence: { id: "page of Ben", seat: ben }, connection: "connected", picture },
    { presence: { id: "page of the Moderator" }, connection: "connected", picture: moderators },
  ];
  const page = { viewer: anna, own: ownLoud, others };

  for (const place of [byDay, inTalk]) {
    expect(frameMedia(theModerator, page, place)).toEqual(frame({ picture: moderators }));
    expect(frameMedia(ben, page, place)).toEqual(frame({ picture }));
    expect(frameMedia("s3", page, place)).toEqual(frame({}));
  }
});
