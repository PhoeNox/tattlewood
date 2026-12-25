<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { theModerator } from "../../table/person";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageTalks } from "./pageTalks.svelte";
  import PeopleList from "./PeopleList.svelte";
  import { talkTexts as texts } from "./talkTexts";

  const page = pageTalks();
  const { talks, ownPerson } = $derived(page);
  const titleId = $props.id();

  const running = $derived(talks.running ?? []);
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.privateTalks[currentLanguage.value]}</h2>
  {#if running.length > 0}
    <ul>
      {#each running as { id, people } (id)}
        <li>
          <PeopleList {people} />
          {#if ownPerson === theModerator && id !== talks.ownTalk?.id}
            <button type="button" onclick={() => page.talk({ type: "join", talk: id })}>
              {texts.join[currentLanguage.value]}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if talks.running !== undefined}
    <p class="soft">{texts.nobodyTalks[currentLanguage.value]}</p>
  {:else if talks.camerasHidden}
    <p class="soft">{texts.untoldAtNight[currentLanguage.value]}</p>
  {/if}
</section>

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
