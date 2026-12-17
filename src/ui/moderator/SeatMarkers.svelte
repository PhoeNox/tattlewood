<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { Game, Seat } from "../../table/game";
  import { markersOf, offeredMarkers, type Marker } from "../../table/markers";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { seatMarkersTexts as texts } from "./seatMarkersTexts";

  interface Props {
    seat: Seat;
    game: Game;
    onact: (action: ModeratorAction) => void;
  }

  const { seat, game, onact }: Props = $props();
  const headingId = $props.id();

  let ownMarker = $state("");

  const placed = $derived(markersOf(seat));
  const offered = $derived(offeredMarkers(game).filter((marker) => !isPlaced(marker)));

  function isPlaced(marker: Marker): boolean {
    const key = JSON.stringify(marker);
    return placed.some(({ text }) => JSON.stringify(text) === key);
  }

  function place(marker: Marker) {
    onact({ type: "placeMarker", seat: seat.id, marker });
  }

  function placeOwn(event: SubmitEvent) {
    event.preventDefault();
    const marker = ownMarker.trim();
    if (marker === "") return;
    place(marker);
    ownMarker = "";
  }
</script>

<section aria-labelledby={headingId}>
  <h3 id={headingId}>{texts.title[currentLanguage.value]}</h3>
  {#if placed.length === 0}
    <p class="soft">{texts.none[currentLanguage.value]}</p>
  {:else}
    <ul>
      {#each placed as { id, text } (id)}
        {@const name = textIn(text, currentLanguage.value)}
        <li>
          <button
            type="button"
            aria-label={texts.remove[currentLanguage.value](name)}
            onclick={() => onact({ type: "removeMarker", seat: seat.id, marker: id })}
          >
            {name} <span aria-hidden="true">×</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  {#if offered.length > 0}
    <div class="offered" role="group" aria-label={texts.offered[currentLanguage.value]}>
      {#each offered as marker (JSON.stringify(marker))}
        <button type="button" onclick={() => place(marker)}>
          {textIn(marker, currentLanguage.value)}
        </button>
      {/each}
    </div>
  {/if}
  <form onsubmit={placeOwn}>
    <label for="{headingId}-own">{texts.own[currentLanguage.value]}</label>
    <input id="{headingId}-own" type="text" bind:value={ownMarker} />
    <button type="submit">{texts.place[currentLanguage.value]}</button>
  </form>
  <p class="soft">{texts.secret[currentLanguage.value]}</p>
</section>

<style>
  section {
    display: grid;
    gap: 8px;
  }

  ul,
  .offered {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  ul button {
    border-color: var(--lantern);
    border-radius: 3px 12px 12px 3px;
    background: var(--lantern);
    color: var(--lantern-ink);
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  .offered button {
    padding: 1px 9px;
  }

  form {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 8px;
  }

  label {
    grid-column: 1 / -1;
    color: var(--soft);
    font-size: 15px;
  }
</style>
