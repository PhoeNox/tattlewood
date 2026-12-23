<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { MediaMesh } from "../../media/mesh";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import type { PublicRoleSet } from "../../table/roleView";
  import type { TalkAction } from "../../talk/talkAction";
  import type { TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PersonTalk from "../talk/PersonTalk.svelte";
  import { seatNotesTexts as texts } from "./seatNotesTexts";

  interface Props {
    /** Without one the Player is told how to choose one. */
    seat: PublicSeat | undefined;
    seats: readonly PublicSeat[];
    roleSet: PublicRoleSet | undefined;
    notes: PrivateNotes;
    talks: TalksView;
    mesh: MediaMesh;
    onnote: (change: NoteChange) => void;
    ontalk: (action: TalkAction) => void;
  }

  const { seat, seats, roleSet, notes, talks, mesh, onnote, ontalk }: Props = $props();
  const fieldId = $props.id();
</script>

{#if seat === undefined}
  <p class="soft">{texts.chooseSeat[currentLanguage.value]}</p>
{:else}
  <section aria-labelledby="{fieldId}-title">
    <h2 id="{fieldId}-title">{seat.playerName}</h2>
    <PersonTalk person={seat.id} {seats} {talks} {mesh} {ontalk} />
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
    {/if}
    <label for="{fieldId}-note">{texts.note[currentLanguage.value]}</label>
    <textarea
      id="{fieldId}-note"
      rows="4"
      placeholder={texts.notePlaceholder[currentLanguage.value](seat.playerName)}
      value={notes.notes[seat.id] ?? ""}
      oninput={(event) => onnote({ seat: seat.id, note: event.currentTarget.value })}
    ></textarea>
    <p class="soft">{texts.onlyHere[currentLanguage.value]}</p>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 2px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }

  label {
    margin-top: 8px;
    color: var(--soft);
    font-size: 15px;
  }

  textarea {
    resize: vertical;
  }

  section p {
    margin-top: 8px;
    font-size: 15px;
  }
</style>
