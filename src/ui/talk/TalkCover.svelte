<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { Timer } from "../../table/timer";
  import { pageTalks } from "./pageTalks.svelte";
  import TalkOverlay from "./TalkOverlay.svelte";

  interface Props {
    mesh: MediaMesh;
    /** By the steady clock of this page. */
    timer: Timer | undefined;
    /** The table, which the overlay covers while it is large. */
    children: Snippet;
  }

  const { mesh, timer, children }: Props = $props();
  const page = pageTalks();
  const { ownTalk } = $derived(page.talks);

  /** Only this page knows; a small overlay stands below the table instead of over it. */
  let isSmall = $state(false);

  /** Changes only with the talk itself, not with who is in it. */
  const talkId = $derived(ownTalk?.id);

  /** Every newly joined talk opens large. */
  $effect.pre(() => {
    if (talkId !== undefined) isSmall = false;
  });
</script>

<div class="cover">
  <div class="table" inert={ownTalk !== undefined && !isSmall}>
    {@render children()}
  </div>
  {#if ownTalk}
    <TalkOverlay
      talk={ownTalk}
      {mesh}
      {timer}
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
   * table most of the height, or as much as its width, and scrolls instead.
   */
  .table {
    min-height: min(100cqw, 65cqh);
  }
</style>
