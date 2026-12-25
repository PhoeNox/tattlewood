<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PublicSeat } from "../../table/playerView";
  import WriteButton from "../chat/WriteButton.svelte";
  import PersonTalk from "../talk/PersonTalk.svelte";

  const { seat }: { seat: PublicSeat } = $props();
  const titleId = $props.id();
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{seat.playerName}</h2>
  <div class="actions">
    <PersonTalk person={seat.id} />
    <WriteButton partner={seat.id} />
  </div>
</section>

<style>
  section {
    display: grid;
    gap: 2px;
    overflow-wrap: anywhere;
  }

  .actions {
    display: grid;
    gap: 8px;
  }
</style>
