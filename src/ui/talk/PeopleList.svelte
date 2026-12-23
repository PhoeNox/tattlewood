<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import type { PersonId } from "../../table/person";
  import type { TalkAction } from "../../talk/talkAction";
  import { mayBeAsked, isConnected, type TalksView } from "../../talk/talksView";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NoConnectionHint from "./NoConnectionHint.svelte";
  import OpenRequest from "./OpenRequest.svelte";
  import { personName, type NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    people: readonly PersonId[];
    /** Who looks at the list. */
    ownPerson: PersonId;
    seats: readonly NamedSeat[];
    talks: TalksView;
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { people, ownPerson, seats, talks, mesh, ontalk }: Props = $props();
</script>

<ul>
  {#each people as person (person)}
    {@const playerName = personName(seats, person, currentLanguage.value)}
    <li>
      {#if person !== ownPerson && mayBeAsked(talks, person)}
        <button
          type="button"
          title={texts.ask[currentLanguage.value]}
          disabled={!isConnected(talks, person)}
          onkeydown={droppingKeyRepeats}
          onclick={() => ontalk({ type: "ask", to: person })}
        >
          {playerName}
        </button>
        {#if talks.asked.includes(person)}
          <OpenRequest {person} {ontalk} />
        {:else if isConnected(talks, person)}
          <NoConnectionHint {person} {mesh} />
        {/if}
      {:else}
        <span>{playerName}</span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
