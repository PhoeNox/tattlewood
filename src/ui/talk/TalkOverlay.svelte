<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import { personOf } from "../../media/presence";
  import { playerNameAt } from "../../table/game";
  import type { PublicSeat } from "../../table/playerView";
  import type { TalkAction } from "../../talk/talkAction";
  import type { PersonId, Talk } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import CameraFrame from "../table/CameraFrame.svelte";
  import { otherFrameMedia, ownFrameMedia } from "../table/frameMedia";
  import { tableTexts } from "../table/tableTexts";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    talk: Talk;
    /** Who looks at it, as one of those in the talk. */
    ownPerson: PersonId;
    seats: readonly PublicSeat[];
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { talk, ownPerson, seats, mesh, ontalk }: Props = $props();
  const { own, others } = $derived(mesh);
  const titleId = $props.id();

  function mediaOf(person: PersonId) {
    const other = $others.find(({ presence }) => personOf(presence) === person);
    return person === ownPerson ? ownFrameMedia($own) : otherFrameMedia(other);
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.privateTalk[currentLanguage.value]}</h2>
  <div class="people">
    {#each talk.people as person (person)}
      {@const playerName = playerNameAt(seats, person) ?? ""}
      <figure>
        <CameraFrame
          label={tableTexts.camera[currentLanguage.value](playerName)}
          symbolCorner="bottom left"
          {...mediaOf(person)}
        />
        <figcaption>{playerName}</figcaption>
      </figure>
    {/each}
  </div>
  <button type="button" class="main" onclick={() => ontalk({ type: "leave" })}>
    {texts.returnToTable[currentLanguage.value]}
  </button>
</section>

<style>
  section {
    position: absolute;
    z-index: 1;
    inset: 0;
    display: grid;
    grid-template-rows: auto 1fr auto;
    justify-items: center;
    gap: 16px;
    padding: 20px;
    background: var(--ground);
    overflow-y: auto;
  }

  .people {
    display: flex;
    flex-wrap: wrap;
    place-content: center;
    gap: 16px;
    width: 100%;
  }

  figure {
    flex: 1 1 300px;
    max-width: min(640px, 100%);
    margin: 0;
  }

  figcaption {
    margin-top: 4px;
    font-weight: 700;
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
