<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts" generics="TableSeat extends { readonly id: SeatId; readonly playerName: string }">
  import type { Snippet } from "svelte";
  import type { MediaMesh } from "../../media/mesh";
  import type { SeatId } from "../../table/game";
  import type { PublicNomination } from "../../table/nominationView";
  import { theModerator, type PersonId } from "../../table/person";
  import Envelopes from "../chat/Envelopes.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { standingInForFocus } from "../focusReturn";
  import CameraFrame from "./CameraFrame.svelte";
  import { circleLayout } from "./circleLayout";
  import FrameButton from "./FrameButton.svelte";
  import { frameMedia, frameTitle, type FrameMedia, type FramePlace } from "./frameMedia";
  import NamePlate from "./NamePlate.svelte";
  import NominationArrow from "./NominationArrow.svelte";
  import type { OpenAtSeats } from "./openAtSeats.svelte";
  import { placeBeside } from "./placeBeside";
  import {
    boxStyle, freeStyle, menuAnchor, sideTowardsMiddle, type PicturePlace,
  } from "./placeStyle";
  import RaisedHand from "./RaisedHand.svelte";
  import SeatMenu from "./SeatMenu.svelte";
  import type { SeatClicks } from "./seatClicks";
  import { seatPlaceOf } from "./seatPlaceOf";
  import SeatToken from "./SeatToken.svelte";
  import type { ShownSeat } from "./shownSeat";
  import { tableTexts as texts } from "./tableTexts";
  import TickingPointer from "./TickingPointer.svelte";

  interface Props {
    /** Clockwise from the top. */
    seats: readonly TableSeat[];
    /** A function, so that `seats` and all that is laid out by them stay the same during a Vote. */
    shownSeat: (seat: TableSeat) => ShownSeat;
    clicks: SeatClicks;
    centre: Snippet;
    /** The Seat of this browser's Player; the Moderator has none. */
    ownSeat?: SeatId;
    mesh: MediaMesh;
    /** Whoever is in a Private Talk that this page may know of. */
    away: ReadonlySet<PersonId>;
    /** Whose Hand is raised, in the order in which they went up. */
    wishes: readonly PersonId[];
    /** Only while a Nomination is open. */
    nomination?: PublicNomination;
    /** Beside the picture of the person it is open for. */
    menu?: Snippet;
    /** On the page of a Player it makes the Moderator's frame a button, as a Seat is one. */
    openAtSeats?: Pick<OpenAtSeats<string>, "menu" | "toggleMenu" | "closeMenu">;
  }

  const {
    seats, shownSeat, clicks, centre, ownSeat, mesh, away, wishes, nomination, menu,
    openAtSeats,
  }: Props = $props();

  let table: HTMLElement;
  let width = $state(0);
  let height = $state(0);
  let coveredWidth = $state(0);
  let coveredHeight = $state(0);

  const layout = $derived.by(() => {
    const size = { width, height };
    const controls = { width: coveredWidth, height: coveredHeight };
    return circleLayout(seats.length, size, controls);
  });

  /** While the table is hidden, everything measures nothing. */
  function measuredOr(kept: number, measured: number): number {
    return table.clientWidth > 0 ? measured : kept;
  }

  const { own, others, camerasHidden } = $derived(mesh);

  const media = $derived({ viewer: ownSeat ?? theModerator, own: $own, others: $others });
  const atTable = $derived<FramePlace>({ at: "table", camerasHidden: $camerasHidden, away });

  const language = $derived(currentLanguage.value);
  const moderatorMedia = $derived(frameMedia(theModerator, media, atTable));
  const moderatorPlace = $derived<PicturePlace>({
    picture: layout.moderatorPicture, free: layout.moderatorFree, nameAt: "top",
  });

  const menuPlace = $derived.by(() => {
    const person = openAtSeats?.menu;
    if (person === theModerator) {
      return { title: texts.moderator[language], side: "right" as const };
    }
    const seat = seats.find(({ id }) => id === person);
    const place = seatPlaceOf(person, seats, layout);
    if (seat === undefined || place === undefined) return undefined;
    return { title: seat.playerName, side: sideTowardsMiddle(place) };
  });

  const nominatorPlace = $derived(seatPlaceOf(nomination?.nominator, seats, layout));
  const nomineePlace = $derived(seatPlaceOf(nomination?.nominee, seats, layout));
  const pointerAt = $derived(nomination?.pointer?.at);
  const timetable = $derived(nomination?.timetable);

  const lowestAmpleMiddle = 290;
  const isMiddleLow = $derived(layout.middle.height < lowestAmpleMiddle);

  const isModeratorMenuOpen = $derived(openAtSeats?.menu === theModerator);

  function toggleModeratorMenu() {
    openAtSeats?.toggleMenu(theModerator);
  }

  function wishNumberOf(person: PersonId): number | undefined {
    const index = wishes.indexOf(person);
    return index === -1 ? undefined : index + 1;
  }

  const moderatorsWish = $derived.by(() => {
    const number = wishNumberOf(theModerator);
    return number && texts.wantsToSpeak[language](number);
  });

  /** Names the Moderator's button, and tells as a Seat does of a raised hand and an absence. */
  const moderatorLabel = $derived.by(() => {
    const awayText = away.has(theModerator) ? texts.away[language] : undefined;
    return [texts.moderator[language], moderatorsWish, awayText]
      .filter((part) => part !== undefined).join(" ");
  });
</script>

{#snippet camera(place: PicturePlace, label: string, shown: FrameMedia)}
  <div class="picture" style="{boxStyle(place.picture)}; {freeStyle(place)}">
    <CameraFrame {label} symbolAt={place.nameAt} {...shown} />
  </div>
{/snippet}

<!-- While the table is hidden it keeps its size, so that everything stands there afterwards. -->
<div
  class="table"
  bind:this={table}
  bind:clientWidth={() => width, (measured) => (width = measuredOr(width, measured))}
  bind:clientHeight={() => height, (measured) => (height = measuredOr(height, measured))}
>
  <div
    class="controls"
    bind:offsetWidth={
      () => coveredWidth, (measured) => (coveredWidth = measuredOr(coveredWidth, measured))
    }
    bind:offsetHeight={
      () => coveredHeight, (measured) => (coveredHeight = measuredOr(coveredHeight, measured))
    }
  ></div>
  {#if width > 0 && height > 0}
    {#if nominatorPlace && nomineePlace && nominatorPlace !== nomineePlace}
      <NominationArrow {layout} from={nominatorPlace} to={nomineePlace} />
    {/if}
    <div class="middle" class:low={isMiddleLow} style={boxStyle(layout.middle)}>
      {@render centre()}
    </div>
    <div class="moderator">
      {@render camera(moderatorPlace, texts.moderatorCamera[language], moderatorMedia)}
      <div class="picture named" style={boxStyle(layout.moderatorPicture)}>
        <NamePlate name={texts.moderator[language]} at="top" />
        {#if openAtSeats && ownSeat !== undefined}
          <FrameButton
            aria-label={moderatorLabel}
            aria-expanded={isModeratorMenuOpen}
            style={isModeratorMenuOpen ? `anchor-name: ${menuAnchor}` : undefined}
            title={frameTitle(moderatorMedia, language)}
            onclick={toggleModeratorMenu}
          />
        {:else if moderatorsWish !== undefined}
          <span class="visually-hidden">{moderatorsWish}</span>
        {/if}
      </div>
    </div>
    <ol {@attach standingInForFocus()} aria-label={texts.seats[language]}>
      {#each seats as tableSeat, index (tableSeat.id)}
        {@const place = layout.seats[index]}
        {@const label = texts.camera[language](tableSeat.playerName)}
        {@const shown = frameMedia(tableSeat.id, media, atTable)}
        <li>
          <SeatToken
            place={placeBeside(shown, place)}
            pictureTitle={frameTitle(shown, language)}
            id={tableSeat.id}
            shown={shownSeat(tableSeat)}
            away={shown.away}
            wishNumber={wishNumberOf(tableSeat.id)}
            isMenuOpen={tableSeat.id === openAtSeats?.menu}
            {clicks}
          />
          {@render camera(place, label, shown)}
        </li>
      {/each}
    </ol>
    <!-- after the discs, so that at a crowded table none of them hides a number -->
    {#each wishes as person, index (person)}
      {@const place = person === theModerator
        ? layout.moderatorHand
        : seatPlaceOf(person, seats, layout)?.raisedHand}
      {#if place}
        <RaisedHand {place} number={wishes.length > 1 ? index + 1 : undefined} />
      {/if}
    {/each}
    <!-- after the pictures, so that an Envelope that rests at a Seat lies over them -->
    <Envelopes {seats} {layout} />
    {#if pointerAt !== undefined}
      <TickingPointer {seats} {layout} at={pointerAt} {timetable} />
    {/if}
    {#if menu && openAtSeats && menuPlace}
      {#key openAtSeats.menu}
        <SeatMenu {...menuPlace} anchor={menuAnchor} onclose={openAtSeats.closeMenu}>
          {@render menu()}
        </SeatMenu>
      {/key}
    {/if}
  {/if}
</div>

<style>
  .table {
    position: relative;
    width: 100%;
    height: 100%;
  }

  /* As large as what the controls of the page cover of the table, for the layout to avoid. */
  .controls {
    position: absolute;
    top: 0;
    right: 0;
    width: var(--covered-width, 0);
    height: var(--covered-height, 0);
    visibility: hidden;
  }

  /* What is written there and does not fit is reached by scrolling, and never lies over a Seat. */
  .middle {
    --told-size: clamp(15px, 5cqi, 18px);

    position: absolute;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, max-content);
    grid-auto-rows: max-content;
    place-content: safe center center;
    gap: 4px;
    text-align: center;
    overflow-y: auto;
    scrollbar-width: thin;
    container-type: size;
  }

  /* Whatever is shown there arranges itself more tightly. */
  .low {
    --told-size: 15px;
    --told-line-height: 1.25;
  }

  .middle :global(h2) {
    font-size: var(--headline-size, clamp(22px, 10cqi, 40px));
  }

  .picture {
    position: absolute;
    transition: var(--movement);
  }

  .named {
    z-index: 1;
  }

  /* The sign for a microphone that is off stands at the start of the line with the name. */
  :is(li, .moderator):has(:global(.microphone-off)) {
    --plate-start: 20px;
  }

  /* A second line at the lower edge lifts the name, and the sign with it. */
  li:has(:global(.plate.bottom > :nth-child(2))) {
    --sign-from-bottom: 15px;
  }

  li:has(:global(.note-line)) :global(.camera) {
    --covered: var(--covered-beside-notes);
    --symbol-flow: var(--symbol-flow-beside-notes);
  }

  :is(li, .moderator):has(:global(.speaking)) {
    --plate-ring: var(--speaking);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    .table {
      --movement:
        left 0.4s ease-in-out,
        top 0.4s ease-in-out,
        width 0.4s ease-in-out,
        height 0.4s ease-in-out;
    }
  }
</style>
