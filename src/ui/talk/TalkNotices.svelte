<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { playerNameAt } from "../../table/game";
  import type { PublicSeat } from "../../table/playerView";
  import type { TalkAction } from "../../talk/talkAction";
  import type { PersonId } from "../../talk/talks";
  import { droppingDoubleClicks } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    askedBy: readonly PersonId[];
    seats: readonly PublicSeat[];
    ontalk: (action: TalkAction) => void;
  }

  const { askedBy, seats, ontalk }: Props = $props();
</script>

<ul
  aria-label={texts.requests[currentLanguage.value]}
  aria-live="polite"
  {@attach droppingDoubleClicks}
>
  {#each askedBy as from (from)}
    {@const playerName = playerNameAt(seats, from) ?? ""}
    <li>
      <span>{texts.wantsToTalk[currentLanguage.value](playerName)}</span>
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
</style>
