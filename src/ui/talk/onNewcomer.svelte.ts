// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { untrack } from "svelte";
import type { RunningTalk } from "../../talk/talks";
import { talkChanges } from "../../talk/talksView";
import { pageTalks } from "./pageTalks.svelte";

/**
 * Reacts whenever someone can hear this person who could not before: a talk has begun for this
 * person, or somebody has joined it. No other news of talks count.
 */
export function onNewcomer(react: () => void): void {
  const page = pageTalks();
  onNewcomerTo(() => page.talks.ownTalk, react);
}

/** As `onNewcomer`, for the talk given. */
export function onNewcomerTo(ownTalk: () => RunningTalk | undefined, react: () => void): void {
  let seen: RunningTalk | undefined;

  $effect(() => {
    const talk = ownTalk();
    const isNews = bringsNewcomer(seen, talk);
    seen = talk;
    if (isNews) untrack(react);
  });
}

function bringsNewcomer(before?: RunningTalk, after?: RunningTalk): boolean {
  if (after === undefined) return false;
  return after.id !== before?.id
    || talkChanges(before, after).some(({ change }) => change === "joined");
}
