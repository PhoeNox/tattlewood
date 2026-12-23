<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack } from "svelte";
  import type { PersonId } from "../../table/person";
  import type { TalkAction } from "../../talk/talkAction";
  import type { RunningTalk } from "../../talk/talks";
  import { acceptanceOf, talkChanges, type TalkChange, type TalksView } from "../../talk/talksView";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { personName, type NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    talks: TalksView;
    seats: readonly NamedSeat[];
    ontalk: (action: TalkAction) => void;
  }

  const { talks, seats, ontalk }: Props = $props();

  /** How long it is told that someone joined or left. */
  const NEWS_MS = 5_000;

  /** With the Seats as they were then: whoever left may have lost theirs, and with it the name. */
  interface TalkNews extends TalkChange {
    readonly seats: readonly NamedSeat[];
  }

  let news = $state.raw<readonly TalkNews[]>([]);
  let seenTalk: RunningTalk | undefined;
  let seenSeats: readonly NamedSeat[] = [];

  $effect(() => {
    const talk = talks.ownTalk;
    untrack(() => followOwnTalk(talk));
  });

  /** News of a talk that this person has left is of no use any more. */
  function followOwnTalk(talk?: RunningTalk) {
    const changes = talkChanges(seenTalk, talk)
      .map((item) => ({ ...item, seats: item.change === "left" ? seenSeats : seats }));
    news = talk?.id === seenTalk?.id ? [...news, ...changes] : [];
    seenTalk = talk;
    seenSeats = seats;
  }

  function forgetLater(item: TalkNews) {
    const timer = setTimeout(() => (news = news.filter((other) => other !== item)), NEWS_MS);
    return () => clearTimeout(timer);
  }

  function requestText(from: PersonId): string {
    const playerName = personName(seats, from, currentLanguage.value);
    const acceptance = acceptanceOf(talks, from);
    return texts[acceptance][currentLanguage.value](playerName);
  }

  const openRequest = $derived(
    talks.askedBy.length === 0 ? undefined : requestText(talks.askedBy[0]),
  );

  /** So that a Talk Request is noticed in another tab as well. */
  $effect(() => {
    if (openRequest === undefined) return;
    const usualTitle = document.title;
    document.title = openRequest;
    return () => (document.title = usualTitle);
  });
</script>

<ul
  aria-label={texts.requests[currentLanguage.value]}
  aria-live="polite"
  {@attach droppingDoubleClicks}
>
  {#each talks.askedBy as from (from)}
    <li>
      <span>{requestText(from)}</span>
      <button
        type="button"
        class="main"
        onclick={() => ontalk({ type: "answer", from, accepted: true })}
      >
        {texts.accept[currentLanguage.value]}
      </button>
      <button type="button" onclick={() => ontalk({ type: "answer", from, accepted: false })}>
        {texts.decline[currentLanguage.value]}
      </button>
    </li>
  {/each}
  {#each talks.declinedBy as to (to)}
    {@const playerName = personName(seats, to, currentLanguage.value)}
    <li>
      <span>{texts.declined[currentLanguage.value](playerName)}</span>
    </li>
  {/each}
  {#each news as item (item)}
    {@const playerName = personName(item.seats, item.person, currentLanguage.value)}
    <li {@attach () => forgetLater(item)}>
      <span>{texts[item.change][currentLanguage.value](playerName)}</span>
    </li>
  {/each}
</ul>

<style>
  /* Beside the buttons of the top bar, which keep their place. */
  ul {
    position: absolute;
    top: 0;
    right: calc(100% + 8px);
    display: grid;
    justify-items: end;
    gap: 8px;
    width: max-content;
    max-width: 50vw;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 6px 6px 12px;
    border: 1px solid var(--line);
    border-left: 3px solid var(--lantern);
    background: var(--raised);
  }

  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  span:only-child {
    padding: 6px 6px 6px 0;
  }
</style>
