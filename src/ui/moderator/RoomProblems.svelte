<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack } from "svelte";
  import type { HostedRoom, RoomProblem } from "../../connection/room";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { roomProblemsTexts as texts } from "./roomProblemsTexts";

  const { room }: { room: HostedRoom } = $props();

  let problems = $state.raw<readonly RoomProblem[]>([]);

  untrack(() => room.onProblems((current) => (problems = current)));
</script>

{#if problems.length > 0}
  <div role="alert">
    {#each problems as problem (problem)}
      <p>{texts[problem][currentLanguage.value]}</p>
    {/each}
  </div>
{/if}

<style>
  div {
    display: grid;
    gap: 10px;
  }

  p {
    padding: 10px 12px;
    border-left: 3px solid var(--lantern);
    background: var(--raised);
  }
</style>
