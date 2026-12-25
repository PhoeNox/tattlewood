<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Game } from "../../table/game";
  import { historyOf, type NominationEvent } from "../../table/history";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nominationTexts } from "../table/nominationTexts";
  import { phaseName } from "../table/phaseName";
  import SnapshotButton from "../table/SnapshotButton.svelte";
  import { historyPanelTexts as texts } from "./historyPanelTexts";

  const { game }: { game: Game } = $props();

  const titleId = $props.id();
  const language = $derived(currentLanguage.value);
  const phases = $derived(historyOf(game));

  function voterLine(voters: NominationEvent["voters"]): string {
    const names = voters.map(({ playerName, weight }) =>
      weight === 1 ? playerName : texts.weighted[language](playerName, weight),
    );
    const list = names.join(", ") || texts.nobody[language];
    return texts.voters[language](list);
  }
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{texts.history[language]}</h2>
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
              <SnapshotButton snapshot={event.snapshot} />
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/each}
</section>

<style>
  section {
    min-width: 0;
    overflow-wrap: anywhere;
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
