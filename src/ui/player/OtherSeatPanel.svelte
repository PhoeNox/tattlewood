<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { PublicRoleSet } from "../../table/roleView";
  import WriteButton from "../chat/WriteButton.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PersonTalk from "../talk/PersonTalk.svelte";
  import { otherSeatPanelTexts as texts } from "./otherSeatPanelTexts";

  interface Props {
    seat: PublicSeat;
    roleSet: PublicRoleSet | undefined;
    notes: PrivateNotes;
    onnote: (change: NoteChange) => void;
  }

  const { seat, roleSet, notes, onnote }: Props = $props();
  const fieldId = $props.id();
</script>

<section aria-labelledby="{fieldId}-title">
  <h2 id="{fieldId}-title">{seat.playerName}</h2>
  <div class="actions">
    <PersonTalk person={seat.id} />
    <WriteButton partner={seat.id} />
  </div>
  {#if roleSet}
    <label for="{fieldId}-guess">{texts.guess[currentLanguage.value]}</label>
    <select
      id="{fieldId}-guess"
      value={notes.guesses[seat.id] ?? ""}
      onchange={(event) => {
        const role = event.currentTarget.value;
        onnote({ seat: seat.id, guess: role === "" ? undefined : role });
      }}
    >
      <option value="">{texts.noGuess[currentLanguage.value]}</option>
      {#each roleSet.roles as { id, name } (id)}
        <option value={id}>{textIn(name, currentLanguage.value)}</option>
      {/each}
    </select>
    <p class="soft">{texts.onlyHere[currentLanguage.value]}</p>
  {/if}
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

  label {
    margin-top: 8px;
    color: var(--soft);
    font-size: 15px;
  }

  section p {
    margin-top: 8px;
    font-size: 15px;
  }
</style>
