// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { untrack } from "svelte";
import type { RunningTalk } from "../../talk/talks";
import { talkChanges } from "../../talk/talksView";
import { pageTalks } from "./pageTalks.svelte";

/** Reacts to each newcomer in the talk of this person, and to no other news of talks. */
export function onNewcomer(react: () => void): void {
  const page = pageTalks();
  let seen = untrack(() => page.talks.ownTalk);

  $effect(() => {
    const { ownTalk } = page.talks;
    const isNews = bringsNewcomer(seen, ownTalk);
    seen = ownTalk;
    if (isNews) untrack(react);
  });
}

/**
 * Whether someone can hear this person now who could not before: a talk has begun for this person,
 * or somebody has joined it.
 */
export function bringsNewcomer(before?: RunningTalk, after?: RunningTalk): boolean {
  if (after === undefined) return false;
  return after.id !== before?.id
    || talkChanges(before, after).some(({ change }) => change === "joined");
}
