<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId; readonly playerName: string }">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import type { Timetable } from "../../table/timetable";
  import { currentLanguage } from "../currentLanguage.svelte";
  import CameraFrame from "./CameraFrame.svelte";
  import { centreInset, moderatorCamera, seatPlace, type SeatSpace } from "./circleLayout";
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
    /** The Seat the pointer of a vote in turn points at. */
    pointer?: SeatId;
    /** By the steady clock of this page. */
    timetable?: Timetable;
  }

  const { seats, seat, centre, ownSeat, mesh, pointer, timetable }: Props = $props();

  const { own, others, camerasHidden } = $derived(mesh);

  /** By night a microphone would tell Players whom the Moderator speaks with in private. */
  const showsMicrophones = $derived(ownSeat === undefined || !$camerasHidden);

  /** What the frame of a Seat shows, or that of the Moderator, who is the one without a Seat. */
  function mediaAt(seat?: SeatId) {
    if (seat === ownSeat) {
      const microphoneOff = showsMicrophones && $own.takesPart && $own.microphone !== "on";
      return {
        picture: $own.picture,
        mirrored: true,
        disconnected: false,
        microphoneOff,
        speaking: $own.speaking,
        unseen: $own.unseen,
      };
    }
    const other = $others.find(({ presence }) => presence.seat === seat);
    const disconnected = other !== undefined && other.connection !== "connected";
    const microphoneOff = showsMicrophones && other?.status?.microphoneOn === false;
    return {
      picture: other?.picture,
      mirrored: false,
      disconnected,
      microphoneOff,
      speaking: other?.status?.speaking === true,
      unseen: false,
    };
  }
</script>

<div class="table">
  <div class="centre" style:inset="{centreInset}%">{@render centre()}</div>
  <CameraFrame
    place={moderatorCamera}
    label={texts.moderatorCamera[currentLanguage.value]}
    {...mediaAt()}
  />
  {#each seats as tableSeat, index (tableSeat.id)}
    <CameraFrame
      place={seatPlace(index, seats.length).camera}
      label={texts.camera[currentLanguage.value](tableSeat.playerName)}
      {...mediaAt(tableSeat.id)}
    />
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
    li {
      transition:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out;
    }
  }
</style>
