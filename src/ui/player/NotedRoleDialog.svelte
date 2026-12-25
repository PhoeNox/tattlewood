<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { RoleId } from "../../content/roles";
  import type { PlayerView, PublicSeat } from "../../table/playerView";
  import { bluffOf, type NoteChange, type PrivateNotes } from "../../table/privateNotes";
  import type { PublicRoleSet } from "../../table/roleView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import RoleDialog from "../table/RoleDialog.svelte";
  import { notedRoleTexts as texts } from "./notedRoleTexts";

  interface Props {
    /** Whose disc was clicked: at the own one a Bluff is chosen, at any other a Guess. */
    seat: PublicSeat;
    view: Pick<PlayerView, "ownSeat" | "believedRole">;
    roleSet: PublicRoleSet;
    notes: PrivateNotes;
    /** What the dialog covers of the table and is needed meanwhile. */
    footer: Snippet;
    onnote: (change: NoteChange) => void;
    onclose: () => void;
  }

  const { seat, view, roleSet, notes, footer, onnote, onclose }: Props = $props();

  const language = $derived(currentLanguage.value);
  const isOwn = $derived(seat.id === view.ownSeat);
  const chosen = $derived(
    isOwn ? bluffOf(notes, seat.id, view.believedRole) : notes.guesses[seat.id],
  );

  function choose(role: RoleId | undefined) {
    if (isOwn) {
      const bluff = role === view.believedRole ? undefined : role;
      onnote({ seat: seat.id, bluff });
    } else {
      onnote({ seat: seat.id, guess: role });
    }
  }
</script>

<RoleDialog
  title={isOwn ? texts.bluffTitle[language] : texts.guessTitle[language](seat.playerName)}
  {roleSet}
  {chosen}
  none={texts[isOwn ? "noBluff" : "noGuess"][language]}
  advice={texts.onlyHere[language]}
  {footer}
  onchoose={choose}
  {onclose}
/>
