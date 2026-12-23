<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId; readonly playerName: string }">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import { theModerator, type PersonId } from "../../table/person";
  import type { Timetable } from "../../table/timetable";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { talkTexts } from "../talk/talkTexts";
  import CameraFrame from "./CameraFrame.svelte";
  import {
    centreInset, moderatorCamera, seatPlace, type CameraPlace, type SeatSpace,
  } from "./circleLayout";
  import { otherFrameMedia, ownFrameMedia } from "./frameMedia";
  import { tableTexts as texts } from "./tableTexts";
  import TickingPointer from "./TickingPointer.svelte";

  interface Props {
    /** Clockwise from the top. */
    seats: readonly TableSeat[];
    seat: Snippet<[TableSeat, SeatSpace]>;
    centre: Snippet;
    /** The Seat of this browser's Player; the Moderator has none. */
    ownSeat?: SeatId;
    mesh: MediaMesh;
    /** Whose frame is greyed out and shows neither a picture nor who speaks. */
    away: ReadonlySet<PersonId>;
    /** The Seat the pointer of a vote in turn points at. */
    pointer?: SeatId;
    /** By the steady clock of this page. */
    timetable?: Timetable;
    moderatorSelected?: boolean;
    /** Makes the Moderator's frame a button, as a Seat is one. */
    onselectModerator?: () => void;
  }

  const {
    seats, seat, centre, ownSeat, mesh, away, pointer, timetable, moderatorSelected = false,
    onselectModerator,
  }: Props = $props();

  const { own, others, camerasHidden } = $derived(mesh);

  /** By night a microphone would tell Players whom the Moderator speaks with in private. */
  const showsMicrophones = $derived(ownSeat === undefined || !$camerasHidden);

  /** Names the Moderator's button, and tells as a Seat does that they are away. */
  const moderatorLabel = $derived.by(() => {
    const name = texts.moderator[currentLanguage.value];
    return away.has(theModerator) ? `${name} ${talkTexts.away[currentLanguage.value]}` : name;
  });

  /** What the frame of a Seat shows, or that of the Moderator, who is the one without a Seat. */
  function mediaAt(seat?: SeatId) {
    const other = $others.find(({ presence }) => presence.seat === seat);
    const media = seat === ownSeat ? ownFrameMedia($own) : otherFrameMedia(other);
    const microphoneOff = showsMicrophones && media.microphoneOff;
    // the mesh has pictures of a Private Talk by night, which the table does not show
    const picture = $camerasHidden ? undefined : media.picture;
    const isAway = away.has(seat ?? theModerator);
    if (isAway) {
      return { ...media, microphoneOff, away: true, picture: undefined, speaking: false };
    }
    // in a Private Talk by night others see the own picture, but nobody does at the table
    const isKeptFromTable = seat === ownSeat && $camerasHidden && media.picture !== undefined;
    return { ...media, microphoneOff, picture, unseen: media.unseen || isKeptFromTable };
  }
</script>

{#snippet camera(place: CameraPlace, label: string, seat?: SeatId)}
  <div
    class="camera-place"
    style:left="{place.left}%"
    style:top="{place.top}%"
    style:width="{place.width}%"
  >
    <CameraFrame {label} symbolCorner={place.symbolCorner} {...mediaAt(seat)} />
    {#if seat === undefined && onselectModerator}
      <button
        type="button"
        class="select"
        aria-label={moderatorLabel}
        aria-pressed={moderatorSelected}
        onclick={onselectModerator}
      ></button>
    {/if}
  </div>
{/snippet}

<div class="table">
  <div class="centre" style:inset="{centreInset}%">{@render centre()}</div>
  {@render camera(moderatorCamera, texts.moderatorCamera[currentLanguage.value])}
  {#each seats as tableSeat, index (tableSeat.id)}
    {@const { camera: place } = seatPlace(index, seats.length)}
    {@const label = texts.camera[currentLanguage.value](tableSeat.playerName)}
    {@render camera(place, label, tableSeat.id)}
  {/each}
  <ol aria-label={texts.seats[currentLanguage.value]}>
    {#each seats as tableSeat, index (tableSeat.id)}
      {@const { left, top, space } = seatPlace(index, seats.length)}
      <li
        style:left="{left}%"
        style:top="{top}%"
        style:width="{space.discSize}cqi"
        style:height="{space.discSize}cqi"
      >
        {@render seat(tableSeat, space)}
      </li>
    {/each}
  </ol>
  {#if pointer !== undefined}
    <TickingPointer {seats} at={pointer} {timetable} />
  {/if}
</div>

<style>
  .table {
    position: relative;
    width: min(100cqw, 100cqh);
    aspect-ratio: 1;
    container-type: inline-size;
  }

  .centre {
    position: absolute;
    display: grid;
    place-content: center;
    gap: 6px;
    text-align: center;
  }

  .centre :global(h2) {
    font-size: clamp(22px, 6cqi, 40px);
  }

  /* Outside the Seat, so that the frame is no part of the button. */
  .camera-place {
    position: absolute;
  }

  /* Over the frame, which keeps its own name and what it tells. */
  .select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 2px solid transparent;
    border-radius: 6px;
    background: none;
  }

  .select:hover {
    border-color: var(--ink);
  }

  .select[aria-pressed="true"] {
    border-color: var(--lantern);
    box-shadow: 0 0 0 4px var(--lantern);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: absolute;
    translate: -50% -50%;
  }

  @media (prefers-reduced-motion: no-preference) {
    .camera-place {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out;
    }

    li {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out;
    }
  }
</style>
