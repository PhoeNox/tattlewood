<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { TalkAction } from "../../talk/talkAction";
  import type { PersonId } from "../../talk/talks";
  import type { TalksView } from "../../talk/talksView";
  import type { NamedSeat } from "./personName";
  import TalkOverlay from "./TalkOverlay.svelte";

  interface Props {
    talks: TalksView;
    /** Who looks at the table. */
    ownPerson: PersonId;
    seats: readonly NamedSeat[];
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
    /** The table, which the overlay covers while this person is in a talk. */
    children: Snippet;
  }

  const { talks, ownPerson, seats, mesh, ontalk, children }: Props = $props();
</script>

<div class="table" inert={talks.ownTalk !== undefined}>
  {@render children()}
</div>
{#if talks.ownTalk}
  <TalkOverlay talk={talks.ownTalk} {talks} {ownPerson} {seats} {mesh} {ontalk} />
{/if}

<style>
  /* What is covered keeps its own place in the layout. */
  .table {
    display: contents;
  }
</style>
