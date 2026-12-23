<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import type { PersonId } from "../../table/person";
  import type { TalkAction } from "../../talk/talkAction";
  import { mayBeAsked, isConnected, runningTalkOf, type TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import NoConnectionHint from "./NoConnectionHint.svelte";
  import OpenRequest from "./OpenRequest.svelte";
  import { personName, type NamedSeat } from "./personName";
  import { talkTexts as texts } from "./talkTexts";

  interface Props {
    person: PersonId;
    seats: readonly NamedSeat[];
    talks: TalksView;
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { person, seats, talks, mesh, ontalk }: Props = $props();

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
  <OpenRequest {person} {ontalk} />
{:else if mayBeAsked(talks, person)}
  {#if isConnected(talks, person)}
    <NoConnectionHint {person} {mesh} />
  {/if}
  <button
    type="button"
    disabled={!isConnected(talks, person)}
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
