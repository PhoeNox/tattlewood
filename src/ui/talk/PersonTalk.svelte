<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { TalkAction } from "../../talk/talkAction";
  import type { PersonId } from "../../talk/talks";
  import { awayFromTable, type TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    person: PersonId;
    talks: TalksView;
    ontalk: (action: TalkAction) => void;
  }

  const { person, talks, ontalk }: Props = $props();

  const isConnected = $derived(talks.connected?.includes(person) === true);
  const isAway = $derived(awayFromTable(talks).has(person));
</script>

{#if talks.asked.includes(person)}
  <p role="status">{texts.asked[currentLanguage.value]}</p>
  <button type="button" onclick={() => ontalk({ type: "withdraw", to: person })}>
    {texts.withdraw[currentLanguage.value]}
  </button>
{:else if talks.mayAsk}
  <button
    type="button"
    disabled={!isConnected || isAway}
    onclick={() => ontalk({ type: "ask", to: person })}
  >
    {texts.ask[currentLanguage.value]}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }
</style>
