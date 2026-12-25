<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId; readonly playerName: string }">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import { theModerator, type PersonId } from "../../table/person";
  import type { Timetable } from "../../table/timetable";
  import Envelopes from "../chat/Envelopes.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import CameraFrame from "./CameraFrame.svelte";
  import {
    centreInset, centreSideInset, moderatorCamera, seatPlace, type CameraPlace, type SeatSpace,
  } from "./circleLayout";
  import FrameButton from "./FrameButton.svelte";
  import { frameMedia, type FramePlace } from "./frameMedia";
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
    /** Whoever is in a Private Talk that this page may know of. */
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

  const media = $derived({ viewer: ownSeat ?? theModerator, own: $own, others: $others });
  const atTable = $derived<FramePlace>({ at: "table", camerasHidden: $camerasHidden, away });

  /** Names the Moderator's button, and tells as a Seat does that they are away. */
  const moderatorLabel = $derived.by(() => {
    const name = texts.moderator[currentLanguage.value];
    return away.has(theModerator) ? `${name} ${texts.away[currentLanguage.value]}` : name;
  });
</script>

{#snippet camera(place: CameraPlace, label: string, person: PersonId)}
  <div
    class="camera-place"
    style:left="{place.left}%"
    style:top="{place.top}%"
    style:width="{place.width}%"
  >
    <CameraFrame
      {label}
      symbolCorner={place.symbolCorner}
      {...frameMedia(person, media, atTable)}
    />
    {#if person === theModerator && onselectModerator}
      <FrameButton
        aria-label={moderatorLabel}
        aria-pressed={moderatorSelected}
        onclick={onselectModerator}
      />
    {/if}
  </div>
{/snippet}

<div class="table">
  <div class="centre" style:inset="{centreInset}% {centreSideInset(seats.length)}%">
    {@render centre()}
  </div>
  {@render camera(moderatorCamera, texts.moderatorCamera[currentLanguage.value], theModerator)}
  {#each seats as tableSeat, index (tableSeat.id)}
    {@const { camera: place } = seatPlace(index, seats.length)}
    {@const label = texts.camera[currentLanguage.value](tableSeat.playerName)}
    {@render camera(place, label, tableSeat.id)}
  {/each}
  <!-- after the frames for the Cameras, so that an Envelope that rests at a Seat lies over them -->
  <Envelopes {seats} />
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
    grid-auto-rows: max-content;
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

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: absolute;
    translate: -50% -50%;
  }

  /*
   * Above the Envelopes, which pass behind all that is written. A long caption reaches into the
   * middle and lies above it, because the Seats come later.
   */
  .centre,
  li {
    z-index: 1;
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
