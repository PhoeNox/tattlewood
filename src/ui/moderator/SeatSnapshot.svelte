<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Seat } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { snapshotMoment } from "../table/snapshotMoment";
  import { seatSnapshotTexts as texts } from "./seatSnapshotTexts";

  interface Props {
    seat: Seat;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, onact }: Props = $props();
  const headingId = $props.id();

  let isAsking = $state(false);

  function send() {
    onact({ type: "sendSnapshot", seat: seat.id, madeAt: Date.now() });
    isAsking = false;
  }
</script>

<section aria-labelledby={headingId}>
  <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
  <p class="soft">{texts.advice[currentLanguage.value]}</p>
  {#if seat.snapshot}
    <p>{texts.held[currentLanguage.value](snapshotMoment(seat.snapshot, currentLanguage.value))}</p>
  {/if}
  {#if isAsking}
    <p>{texts.question[currentLanguage.value](seat.playerName)}</p>
    <div class="choices">
      <button type="button" class="main" onclick={send}>
        {texts.confirm[currentLanguage.value](seat.playerName)}
      </button>
      <button type="button" onclick={() => (isAsking = false)}>
        {texts.cancel[currentLanguage.value]}
      </button>
    </div>
  {:else}
    <button type="button" onclick={() => (isAsking = true)}>
      {texts[seat.snapshot ? "sendNew" : "send"][currentLanguage.value]}
    </button>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    overflow-wrap: anywhere;
  }

  section > button {
    justify-self: start;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
