<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PersonId } from "../../table/person";
  import { mayBeAsked, isConnected } from "../../talk/talksView";
  import { droppingKeyRepeats } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NoConnectionHint from "./NoConnectionHint.svelte";
  import OpenRequest from "./OpenRequest.svelte";
  import { pageTalks } from "./pageTalks.svelte";
  import { personName } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  const { people }: { people: readonly PersonId[] } = $props();
  const page = pageTalks();
  const { talks, ownPerson, seats } = $derived(page);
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
          onclick={() => page.talk({ type: "ask", to: person })}
        >
          {playerName}
        </button>
        {#if talks.asked.includes(person)}
          <OpenRequest {person} />
        {:else if isConnected(talks, person)}
          <NoConnectionHint {person} />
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
