<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import { theModerator, type PersonId } from "../../table/person";
  import type { TalkAction } from "../../talk/talkAction";
  import type { TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import PeopleList from "./PeopleList.svelte";
  import type { NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    ownPerson: PersonId;
    seats: readonly NamedSeat[];
    talks: TalksView;
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { ownPerson, seats, talks, mesh, ontalk }: Props = $props();
  const titleId = $props.id();

  const running = $derived(talks.running ?? []);
</script>

{#if running.length > 0}
  <section aria-labelledby={titleId}>
    <h2 id={titleId}>{texts.privateTalks[currentLanguage.value]}</h2>
    <ul>
      {#each running as { id, people } (id)}
        <li>
          <PeopleList {people} {ownPerson} {seats} {talks} {mesh} {ontalk} />
          {#if ownPerson === theModerator && id !== talks.ownTalk?.id}
            <button type="button" onclick={() => ontalk({ type: "join", talk: id })}>
              {texts.join[currentLanguage.value]}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 6px;
    min-width: 0;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  ul > li {
    display: grid;
    justify-items: start;
    gap: 8px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
  }
</style>
