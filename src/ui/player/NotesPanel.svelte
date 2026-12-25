<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { notesPanelTexts as texts } from "./notesPanelTexts";

  interface Props {
    /** All but the own one. */
    seats: readonly PublicSeat[];
    notes: PrivateNotes;
    onnote: (change: NoteChange) => void;
  }

  const { seats, notes, onnote }: Props = $props();
  const titleId = $props.id();
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.notes[currentLanguage.value]}</h2>
  <p class="soft">{texts.onlyHere[currentLanguage.value]}</p>
  {#each seats as { id, playerName } (id)}
    <label>
      {playerName}
      <textarea
        rows="2"
        placeholder={texts.placeholder[currentLanguage.value](playerName)}
        value={notes.notes[id] ?? ""}
        oninput={(event) => onnote({ seat: id, note: event.currentTarget.value })}
      ></textarea>
    </label>
  {/each}
</section>

<style>
  section {
    display: grid;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  label {
    display: grid;
    gap: 4px;
    font-weight: 700;
  }

  textarea {
    font-weight: 400;
    resize: vertical;
  }
</style>
