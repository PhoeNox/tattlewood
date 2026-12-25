<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Seat } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { snapshotMoment } from "../table/snapshotMoment";
  import ConfirmedButton from "./ConfirmedButton.svelte";
  import { seatSnapshotTexts as texts } from "./seatSnapshotTexts";

  interface Props {
    seat: Seat;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, onact }: Props = $props();
  const headingId = $props.id();

  function send() {
    onact({ type: "sendSnapshot", seat: seat.id, madeAt: Date.now() });
  }
</script>

<section aria-labelledby={headingId}>
  <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
  <p class="soft">{texts.advice[currentLanguage.value]}</p>
  {#if seat.snapshot}
    <p>{texts.held[currentLanguage.value](snapshotMoment(seat.snapshot, currentLanguage.value))}</p>
  {/if}
  <ConfirmedButton
    label={texts[seat.snapshot ? "sendNew" : "send"][currentLanguage.value]}
    question={texts.question[currentLanguage.value](seat.playerName)}
    keep={texts.cancel[currentLanguage.value]}
    confirm={texts.confirm[currentLanguage.value](seat.playerName)}
    onconfirm={send}
  />
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    overflow-wrap: anywhere;
  }
</style>
