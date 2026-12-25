<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Snippet } from "svelte";
  import { droppingKeyRepeats } from "../clickGuards";
  import Tip from "./Tip.svelte";
  import { TipTrigger, type TipSide } from "./tipTrigger.svelte";

  interface Props {
    /** Names the button, where what is written on it does not. */
    label?: string;
    /** What is written on it. */
    children: Snippet;
    /** What the tip beside it tells, a line each. */
    lines: readonly string[];
    /** Says below them what a click does. */
    hint?: string;
    tipSide: TipSide;
    away: boolean;
    onclick: (event: MouseEvent) => void;
  }

  const { label, children, lines, hint, tipSide, away, onclick }: Props = $props();

  const id = $props.id();
  const tipId = `${id}-tip`;
  const anchor = `--${id}-tag`;
  const tip = new TipTrigger();

  /** Not every browser gives a clicked button the focus, and what it opens returns it here. */
  function click(event: MouseEvent & { currentTarget: HTMLElement }) {
    event.currentTarget.focus();
    tip.hide();
    onclick(event);
  }
</script>

<span role="listitem">
  <button
    type="button"
    class="wooden-tag"
    class:away
    aria-label={label}
    aria-describedby={tip.isShown ? tipId : undefined}
    style:anchor-name={anchor}
    onclick={click}
    onkeydown={droppingKeyRepeats}
    {@attach tip.attach}
  >{@render children()}</button>
  {#if tip.isShown}
    <Tip id={tipId} {anchor} side={tipSide} onclose={tip.hide}>
      <div>
        {#each lines as line, index (index)}
          <p>{line}</p>
        {/each}
        {#if hint !== undefined}
          <p class="soft">{hint}</p>
        {/if}
      </div>
    </Tip>
  {/if}
</span>

<style>
  span {
    display: flex;
    justify-content: inherit;
  }

  /* Above what the tags of a crowded table may lie on. */
  button {
    position: relative;
    z-index: 1;
    max-width: 100%;
    padding: 0 5px;
    overflow: hidden;
    font-size: 13px;
    line-height: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: auto;
    user-select: none;
    -webkit-touch-callout: none;
  }

  /* Its text stays readable. */
  .away {
    background: color-mix(in srgb, var(--marker) 50%, transparent);
    filter: grayscale(1);
  }

  p {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
</style>
