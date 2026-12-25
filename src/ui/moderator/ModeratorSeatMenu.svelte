<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { currentLanguage } from "../currentLanguage.svelte";
  import PersonActions from "../table/PersonActions.svelte";
  import { moderatorSeatMenuTexts as texts } from "./moderatorSeatMenuTexts";
  import SeatDetails from "./SeatDetails.svelte";
  import SeatLife from "./SeatLife.svelte";
  import type { SeatMenuProps } from "./seatMenuProps";
  import SeatNominations from "./SeatNominations.svelte";

  const details: SeatMenuProps = $props();
  const { seat, game, onact, onnominate } = $derived(details);

  let hasMore = $state(false);

  /** On whichever of the two has taken the place of the other one. */
  function focus(button: HTMLButtonElement) {
    if (document.activeElement === document.body) button.focus();
  }
</script>

{#if hasMore}
  <button type="button" {@attach focus} onclick={() => (hasMore = false)}>
    <span aria-hidden="true">‹</span> {texts.back[currentLanguage.value]}
  </button>
  <hr />
  <SeatDetails {...details} />
{:else}
  <PersonActions person={seat.id} />
  <SeatNominations {seat} {game} {onnominate} />
  <hr />
  <SeatLife {seat} {onact} />
  <hr />
  <button type="button" {@attach focus} onclick={() => (hasMore = true)}>
    {texts.more[currentLanguage.value]} <span aria-hidden="true">›</span>
  </button>
{/if}
