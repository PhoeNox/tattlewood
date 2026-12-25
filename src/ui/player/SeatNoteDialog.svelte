<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { PublicSeat } from "../../table/playerView";
  import type { NoteChange, PrivateNotes } from "../../table/privateNotes";
  import { currentLanguage } from "../currentLanguage.svelte";
  import TagDialog from "../table/TagDialog.svelte";
  import { notesPanelTexts } from "./notesPanelTexts";
  import { seatNoteTexts as texts } from "./seatNoteTexts";

  interface Props {
    seat: PublicSeat;
    notes: PrivateNotes;
    /** As of a TagDialog. */
    draft: string | undefined;
    /** What the dialog covers of the table and is needed meanwhile. */
    footer: Snippet;
    onnote: (change: NoteChange) => void;
    onclose: () => void;
  }

  let { seat, notes, draft = $bindable(), footer, onnote, onclose }: Props = $props();

  const language = $derived(currentLanguage.value);

  function add(text: string) {
    onnote({ seat: seat.id, addNote: text });
  }

  function remove(note: number) {
    onnote({ seat: seat.id, removeNote: note });
  }
</script>

<TagDialog
  title={texts.title[language](seat.playerName)}
  tags={notes.notes[seat.id] ?? []}
  removeName={texts.remove[language]}
  ownLabel={texts.own[language]}
  bind:draft
  advice={notesPanelTexts.onlyHere[language]}
  {footer}
  onadd={add}
  onremove={remove}
  {onclose}
/>
