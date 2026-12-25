<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import RoleSummary from "./RoleSummary.svelte";
  import type { TipSide } from "./tipTrigger.svelte";
  import type { ToldRole } from "./toldRole";

  interface Props {
    id: string;
    /** One below the other. */
    told: readonly ToldRole[];
    /** The anchor-name of what it stands beside. */
    anchor: string;
    side: TipSide;
    onclose: () => void;
  }

  const { id, told, anchor, side, onclose }: Props = $props();

  /** Closes nothing else instead, because it also comes by itself, wherever the mouse rests. */
  function closeOnEscape({ key }: KeyboardEvent) {
    if (key === "Escape") onclose();
  }
</script>

<!-- In the capture phase, so that a new long press on the same element begins only after it. -->
<svelte:window onpointerdowncapture={onclose} onkeydown={closeOnEscape} />

<div
  {id}
  class={side}
  role="tooltip"
  popover="manual"
  style:position-anchor={anchor}
  {@attach (tip: HTMLElement) => tip.showPopover()}
>
  {#each told as one, index (index)}
    <RoleSummary told={one} />
  {/each}
</div>

<style>
  /* A popover, because it has to lie over the drawers and over an open dialog as well. */
  div {
    position: fixed;
    inset: auto;
    position-try-fallbacks: flip-block, flip-inline;
    gap: 12px;
    width: 262px;
    margin: 7px;
    padding: 11px 13px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--panel);
    box-shadow: 0 6px 24px #000a;
    color: var(--ink);
    pointer-events: none;
  }

  div:popover-open {
    display: grid;
  }

  .top {
    position-area: top;
  }

  .bottom {
    position-area: bottom;
  }

  .left {
    position-area: left;
  }

  .right {
    position-area: right;
  }
</style>
