<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Team } from "../../content/rulebook";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "./nameOf";
  import { tableTexts as texts } from "./tableTexts";

  const { teams, winner }: { teams: readonly Team[]; winner: string } = $props();

  const teamName = $derived(nameOf(teams, winner, currentLanguage.value) ?? winner);
</script>

<h2>{texts.wins[currentLanguage.value](teamName)}</h2>

<style>
  h2 {
    font-size: clamp(22px, 6cqi, 40px);
  }
</style>
