<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PublicSeat } from "../../table/playerView";
  import type { PrivateNotes } from "../../table/privateNotes";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { notesPanelTexts as texts } from "./notesPanelTexts";

  interface Props {
    seats: readonly PublicSeat[];
    notes: PrivateNotes;
  }

  const { seats, notes }: Props = $props();
  const titleId = $props.id();

  const noted = $derived(seats.filter((seat) => seat.id in notes.notes));
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.notes[currentLanguage.value]}</h2>
  <p class="soft">{texts.onlyHere[currentLanguage.value]}</p>
  {#each noted as { id, playerName } (id)}
    <div role="group" aria-labelledby="{titleId}-{id}">
      <h3 id="{titleId}-{id}">{playerName}</h3>
      <ul>
        {#each notes.notes[id] as note (note.id)}
          <li>{note.text}</li>
        {/each}
      </ul>
    </div>
  {:else}
    <p class="soft">{texts.none[currentLanguage.value]}</p>
  {/each}
</section>

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  ul {
    margin: 4px 0 0;
    padding-inline-start: 1.2em;
  }

  /* A note taken over from one text may be of several lines. */
  li {
    white-space: pre-line;
  }
</style>
