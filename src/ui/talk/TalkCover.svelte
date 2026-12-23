<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { PersonId } from "../../table/person";
  import type { TalkAction } from "../../talk/talkAction";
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
    /** The table, which the overlay covers while it is large. */
    children: Snippet;
  }

  const { talks, ownPerson, seats, mesh, ontalk, children }: Props = $props();

  /** Only this page knows; a small overlay stands below the table instead of over it. */
  let isSmall = $state(false);

  /** Changes only with the talk itself, not with who is in it. */
  const talkId = $derived(talks.ownTalk?.id);

  /** Every newly joined talk opens large. */
  $effect.pre(() => {
    if (talkId !== undefined) isSmall = false;
  });
</script>

<div class="cover">
  <div class="table" inert={talks.ownTalk !== undefined && !isSmall}>
    {@render children()}
  </div>
  {#if talks.ownTalk}
    <TalkOverlay
      talk={talks.ownTalk}
      {talks}
      {ownPerson}
      {seats}
      {mesh}
      {ontalk}
      {isSmall}
      onresize={() => (isSmall = !isSmall)}
    />
  {/if}
</div>

<style>
  .cover {
    display: grid;
    grid-template: minmax(auto, 1fr) minmax(0, auto) / minmax(0, 1fr);
    place-self: stretch;
    min-width: 0;
    min-height: 0;
  }

  /*
   * The table is as large as what a small overlay leaves. However many it shows, it leaves the
   * table its full width, or else most of the height, and scrolls instead.
   */
  .table {
    display: grid;
    place-items: center;
    min-height: min(100cqw, 65cqh);
    container-type: size;
  }
</style>
