<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { lifeTexts } from "./lifeTexts";

  interface Props {
    playerName: string;
    /** The name of a Role, shown on the disc. */
    role?: string;
    /** A Pending Death is passed only to the Moderator's table. */
    life?: Life;
    /** Short lines under the name, such as "you". */
    notes?: readonly string[];
    faded?: boolean;
    selected?: boolean;
    onselect?: () => void;
  }

  const {
    playerName, role, life = "alive", notes = [], faded = false, selected = false, onselect,
  }: Props = $props();
</script>

{#snippet token()}
  <span
    class="disc"
    class:faded
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
  >
    {#if role}<span class="role">{role}</span>{/if}
  </span>
  <span class="name" class:dead={life === "dead"}>{playerName}</span>
  {#if life !== "alive"}
    <span class="life">{lifeTexts[life][currentLanguage.value]}</span>
  {/if}
  {#each notes as note (note)}
    <span class="note">{note}</span>
  {/each}
{/snippet}

{#if onselect}
  <button type="button" class="seat" class:selected aria-pressed={selected} onclick={onselect}>
    {@render token()}
  </button>
{:else}
  <div class="seat" class:selected>{@render token()}</div>
{/if}

<style>
  .seat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    text-align: center;
  }

  .disc {
    display: grid;
    place-content: center;
    width: var(--disc-size);
    height: var(--disc-size);
    border: 3px solid var(--edge);
    border-radius: 50%;
    background: var(--disc);
  }

  /* A long name may reach beyond the disc, but not beyond the Seat. */
  .role {
    max-width: min(17cqi, 0.98 * var(--chord));
    padding: 1px 3px;
    border-radius: 4px;
    background: var(--disc);
    color: var(--disc-ink);
    font: 600 clamp(11px, 2.1cqi, 17px) / 1 var(--display);
    text-align: center;
  }

  .disc.faded {
    border-style: dashed;
    background: none;
  }

  /* after .faded, so that an absent Player's death still shows */
  .disc.pending-death {
    border: 4px solid var(--death);
    outline: 2px dotted var(--death);
    outline-offset: 2px;
  }

  .disc.dead {
    background: var(--fallen);
  }

  .name.dead {
    text-decoration: line-through;
  }

  /* Told in words to assistive technology only, because a line more would not fit at 15 Seats. */
  .life {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  button.seat:hover .disc {
    border-color: var(--ink);
  }

  .selected .disc {
    border-color: var(--lantern);
    box-shadow: 0 0 0 4px var(--lantern);
  }

  .name,
  .note {
    max-width: 100%;
    padding: 0 5px;
    border-radius: 4px;
    background: var(--ground);
    line-height: 1.1;
    overflow-wrap: anywhere;
  }

  .name {
    font-size: clamp(13px, 2.6cqi, 19px);
    font-weight: 700;
  }

  .note {
    font-size: clamp(12px, 2cqi, 15px);
  }
</style>
