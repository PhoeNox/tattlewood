<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId; readonly playerName: string }">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import type { Timetable } from "../../table/timetable";
  import { theModerator, type PersonId } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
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
  }

  const { seats, seat, centre, ownSeat, mesh, away, pointer, timetable }: Props = $props();

  const { own, others, camerasHidden } = $derived(mesh);

  /** By night a microphone would tell Players whom the Moderator speaks with in private. */
  const showsMicrophones = $derived(ownSeat === undefined || !$camerasHidden);

  /** What the frame of a Seat shows, or that of the Moderator, who is the one without a Seat. */
  function mediaAt(seat?: SeatId) {
    const other = $others.find(({ presence }) => presence.seat === seat);
    const media = seat === ownSeat ? ownFrameMedia($own) : otherFrameMedia(other);
    const microphoneOff = showsMicrophones && media.microphoneOff;
    const isAway = away.has(seat ?? theModerator);
    return isAway
      ? { ...media, microphoneOff, away: true, picture: undefined, speaking: false }
      : { ...media, microphoneOff };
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
    width: min(100%, 100vh - 16px);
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
