<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PersonId } from "../../table/person";
  import { mayBeAsked, isConnected, runningTalkOf } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NoConnectionHint from "./NoConnectionHint.svelte";
  import OpenRequest from "./OpenRequest.svelte";
  import { pageTalks } from "./pageTalks.svelte";
  import { personName } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  const { person }: { person: PersonId } = $props();
  const page = pageTalks();
  const { talks, seats } = $derived(page);

  const talk = $derived(runningTalkOf(talks, person));
  const companions = $derived(
    talk?.people
      .filter((other) => other !== person)
      .map((other) => personName(seats, other, currentLanguage.value))
      .join(", "),
  );
</script>

{#if companions === ""}
  <p>{texts.talkingAlone[currentLanguage.value]}</p>
{:else if companions !== undefined}
  <p>{texts.talkingWith[currentLanguage.value](companions)}</p>
{/if}
{#if talks.asked.includes(person)}
  <OpenRequest {person} />
{:else if mayBeAsked(talks, person)}
  {#if isConnected(talks, person)}
    <NoConnectionHint {person} />
  {/if}
  <button
    type="button"
    disabled={!isConnected(talks, person)}
    onclick={() => page.talk({ type: "ask", to: person })}
  >
    {texts.ask[currentLanguage.value]}
  </button>
{/if}

<style>
  button {
    justify-self: start;
  }
</style>
