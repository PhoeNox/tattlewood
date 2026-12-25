<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { VoteStanding } from "../../table/voteStanding";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "./nominationTexts";
  import { standingTexts as texts } from "./standingTexts";

  const { standing }: { standing: VoteStanding } = $props();

  const language = $derived(currentLanguage.value);
  const { leaders, needed } = $derived(standing);
  const votes = $derived(nominationTexts.votes[language](standing.votes));
</script>

<p class="standing">
  <strong>
    {leaders.length > 1
      ? texts.tie[language](leaders.join(texts.and[language]), votes)
      : texts.leads[language](leaders[0], votes)}.
  </strong>
  {needed === undefined
    ? nominationTexts.noMinimum[language]
    : nominationTexts.needed[language](needed)}.
  {texts[standing.suffices ? "suffices" : "doesNotSuffice"][language]}
</p>

<style>
  p {
    font-size: clamp(15px, 5cqi, 18px);
    overflow-wrap: anywhere;
  }

  @container (height < 290px) {
    p {
      font-size: 15px;
      line-height: 1.25;
    }
  }
</style>
