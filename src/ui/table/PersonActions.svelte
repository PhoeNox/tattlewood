<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { PersonId } from "../../table/person";
  import { mayBeAsked, runningTalkOf } from "../../talk/talksView";
  import { chatTexts } from "../chat/chatTexts";
  import { pageChats } from "../chat/pageChats.svelte";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { pageTalks } from "../talk/pageTalks.svelte";
  import PersonTalk from "../talk/PersonTalk.svelte";
  import { seatMenuTexts as texts } from "./seatMenuTexts";

  /** What this page can do now with someone else at the table, by voice or in writing. */
  const { person }: { person: PersonId } = $props();
  const { talks } = $derived(pageTalks());
  const page = pageChats();

  const canWrite = $derived(
    page.chats.own.some(({ partner, lock }) => partner === person && lock === undefined),
  );
  const isTalkTold = $derived(
    runningTalkOf(talks, person) !== undefined || talks.asked.includes(person)
      || mayBeAsked(talks, person),
  );
</script>

<PersonTalk {person} />
{#if canWrite}
  <button type="button" onclick={() => page.opened.write(person)}>
    {chatTexts.write[currentLanguage.value]}
  </button>
{:else if !isTalkTold}
  <p class="soft">{texts.nothing[currentLanguage.value]}</p>
{/if}
