<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game } from "../../table/game";
  import { historyOf, type NominationEvent } from "../../table/history";
  import type { RunningTalk } from "../../talk/talks";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "../table/nominationTexts";
  import { phaseName } from "../table/phaseName";
  import SnapshotButton from "../table/SnapshotButton.svelte";
  import { historyPanelTexts as texts } from "./historyPanelTexts";

  const { game, ownTalk }: { game: Game; ownTalk?: RunningTalk } = $props();

  const summaryId = $props.id();
  const language = $derived(currentLanguage.value);
  let isOpen = $state(false);
  const phases = $derived(isOpen ? historyOf(game) : []);

  function voterLine(voters: NominationEvent["voters"]): string {
    if (voters.length === 0) return texts.nobody[language];
    const names = voters.map(({ playerName, weight }) =>
      weight === 1 ? playerName : texts.weighted[language](playerName, weight),
    );
    return names.join(", ");
  }
</script>

<details aria-labelledby={summaryId} bind:open={isOpen}>
  <summary id={summaryId}>{texts.history[language]}</summary>
  {#each phases as { phase, events }, index (phases.length - index)}
    <h3>{phaseName(phase, language)}</h3>
    <ul>
      {#each events as event, eventIndex (events.length - eventIndex)}
        <li>
          {#if event.type === "nominated"}
            {nominationTexts.nominates[language](event.nominatorName, event.nomineeName)}:
            {nominationTexts.votes[language](event.total)}
            <br />
            <span class="soft">{voterLine(event.voters)}</span>
          {:else}
            {texts[event.type][language](event.playerName)}
            {#if event.type === "snapshotSent"}
              <SnapshotButton snapshot={event.snapshot} {ownTalk} />
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/each}
</details>

<style>
  details {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  summary {
    font-size: 1.5em;
    font-weight: 600;
    line-height: 1.1;
  }

  h3 {
    margin: 14px 0 4px;
    font-size: 17px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: 7px 0;
    border-top: 1px solid var(--line);
  }

  .soft {
    font-size: 15px;
  }
</style>
