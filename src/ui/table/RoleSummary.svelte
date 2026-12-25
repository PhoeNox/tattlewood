<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roleTexts } from "./roleTexts";
  import TeamMark from "./TeamMark.svelte";
  import type { ToldRole } from "./toldRole";

  const { told }: { told: ToldRole } = $props();
  const { name, roleType, team, ability, hint, remark } = $derived(told);
</script>

<div>
  <p class="name">{name}</p>
  {#if remark !== undefined}
    <p class="soft">{remark}</p>
  {/if}
  {#if team}
    <p class="soft">
      <TeamMark {team} />
      {roleType === undefined
        ? roleTexts.team[currentLanguage.value](team.name)
        : roleTexts.teamAndType[currentLanguage.value](team.name, roleType)}
    </p>
  {:else if roleType !== undefined}
    <p class="soft">{roleType}</p>
  {/if}
  {#if ability !== undefined}
    <p class="ability">{ability}</p>
  {/if}
  {#if hint !== undefined}
    <p class="soft">{hint}</p>
  {/if}
</div>

<style>
  div {
    display: grid;
    gap: 2px;
    font-size: 16px;
    overflow-wrap: anywhere;
  }

  .name {
    font: 600 20px/1.1 var(--display);
  }

  .ability {
    margin-top: 3px;
  }
</style>
