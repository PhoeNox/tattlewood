<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Team } from "../../content/rulebook";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { shownTeam } from "./shownTeam";
  import { tableTexts as texts } from "./tableTexts";
  import TeamMark from "./TeamMark.svelte";

  const { teams, winner }: { teams: readonly Team[]; winner: string } = $props();

  const team = $derived(shownTeam(teams, winner, currentLanguage.value));
</script>

<h2>
  {#if team}
    <TeamMark {team} />
  {/if}
  {texts.wins[currentLanguage.value](team?.name ?? winner)}
</h2>

<style>
  /* on one line, because in a low middle a vote may still be told below */
  @container (height < 290px) {
    h2 {
      --headline-size: 20px;
    }
  }
</style>
