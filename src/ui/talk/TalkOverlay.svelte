<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import { personOf } from "../../media/presence";
  import type { TalkAction } from "../../talk/talkAction";
  import { theModerator, type PersonId } from "../../talk/talks";
  import type { OwnTalk, TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import CameraFrame from "../table/CameraFrame.svelte";
  import { ownFrameMedia, separatedFrameMedia, talkFrameMedia } from "../table/frameMedia";
  import { tableTexts } from "../table/tableTexts";
  import PeopleList from "./PeopleList.svelte";
  import { personName, type NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    talk: OwnTalk;
    talks: TalksView;
    /** Who looks at it, as one of those in the talk. */
    ownPerson: PersonId;
    seats: readonly NamedSeat[];
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { talk, talks, ownPerson, seats, mesh, ontalk }: Props = $props();
  const { own, others } = $derived(mesh);
  const titleId = $props.id();

  const everyone = $derived([theModerator, ...seats.map((seat) => seat.id)]);
  const outside = $derived(
    everyone.filter((person) => person !== ownPerson && !talk.people.includes(person)),
  );

  function mediaOf(person: PersonId) {
    if (person === ownPerson) return ownFrameMedia($own);
    if (talk.separatedFrom.includes(person)) return separatedFrameMedia;
    const other = $others.find(({ presence }) => personOf(presence) === person);
    return talkFrameMedia(other);
  }

  function cameraLabel(person: PersonId, name: string): string {
    const language = currentLanguage.value;
    return person === theModerator
      ? tableTexts.moderatorCamera[language]
      : tableTexts.camera[language](name);
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.privateTalk[currentLanguage.value]}</h2>
  <div class="people">
    {#each talk.people as person (person)}
      {@const name = personName(seats, person, currentLanguage.value)}
      <figure>
        <CameraFrame
          label={cameraLabel(person, name)}
          symbolCorner="bottom left"
          {...mediaOf(person)}
        />
        <figcaption>{name}</figcaption>
      </figure>
    {/each}
  </div>
  {#if talks.mayAsk && outside.length > 0}
    <div class="ask-more">
      <h3>{texts.askMore[currentLanguage.value]}</h3>
      <PeopleList people={outside} {ownPerson} {seats} {talks} {mesh} {ontalk} />
    </div>
  {/if}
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
    grid-template-rows: auto 1fr;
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

  .ask-more {
    display: grid;
    justify-items: center;
    gap: 6px;
  }

  figcaption {
    margin-top: 4px;
    font-weight: 700;
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
