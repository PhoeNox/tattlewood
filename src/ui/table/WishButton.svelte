<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack } from "svelte";
  import type { WishToSpeak } from "../../table/wishToSpeak";
  import { isJustAfter } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageTalks } from "../talk/pageTalks.svelte";
  import ControlButton from "./ControlButton.svelte";
  import { nominationTexts as texts } from "./nominationTexts";
  import { pageShortcuts } from "./shortcuts.svelte";
  import { shortcutTexts } from "./shortcutTexts";
  import SignMark from "./SignMark.svelte";

  interface Props {
    isRaised: boolean;
    /** Then this button cannot be used. */
    areHandsVotes: boolean;
    onact: (action: WishToSpeak) => void;
    /** Of a Player: the button that moves their hand in a Vote, which the key presses instead. */
    voteButton?: () => HTMLButtonElement | undefined;
  }

  const { isRaised, areHandsVotes, onact, voteButton }: Props = $props();
  const page = pageTalks();
  const shortcuts = pageShortcuts();

  let button = $state<HTMLButtonElement>();

  const isUsable = $derived(!areHandsVotes && page.talks.ownTalk === undefined);
  const label = $derived(texts[isRaised ? "lowerHand" : "raiseHand"][currentLanguage.value]);

  let wereVotes = untrack(() => areHandsVotes);
  let changedAt = -Infinity;

  $effect.pre(() => {
    if (areHandsVotes === wereVotes) return;
    wereVotes = areHandsVotes;
    changedAt = Date.now();
  });

  $effect(() => shortcuts.offer(() => [{
    id: "hand",
    label: shortcutTexts.hand[currentLanguage.value],
    button: () => voteButton?.() ?? (isUsable ? button : undefined),
    // a press right after the change was still meant for the other button
    isPaused: () => isJustAfter(changedAt),
  }]));
</script>

<ControlButton
  bind:element={button}
  {label}
  isOn={isRaised}
  shortcut="hand"
  disabled={!isUsable}
  onclick={() => onact({ type: "wishToSpeak", raised: !isRaised })}
>
  <SignMark shows="hand" />
</ControlButton>
