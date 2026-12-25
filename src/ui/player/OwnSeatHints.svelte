<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PlayerView } from "../../table/playerView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { ownSeatHintsTexts as texts } from "./ownSeatHintsTexts";

  /** Nothing can be done with oneself, so it tells what can be done elsewhere. */
  const { view }: { view: PlayerView } = $props();
</script>

{#if !view.rolesShown}
  <p class="soft">{texts.waiting[currentLanguage.value]}</p>
{/if}
{#if view.roleSet}
  <p class="soft">{texts.chooseDisc[currentLanguage.value]}</p>
{/if}
{#if view.seats.length > 1}
  <p class="soft">{texts.choosePicture[currentLanguage.value]}</p>
{/if}
