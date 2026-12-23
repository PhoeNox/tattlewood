<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { MediaMesh } from "../../media/mesh";
  import { theModerator } from "../../table/person";
  import type { PublicSeat } from "../../table/playerView";
  import type { TalkAction } from "../../talk/talkAction";
  import type { TalksView } from "../../talk/talksView";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { tableTexts } from "../table/tableTexts";
  import PersonTalk from "../talk/PersonTalk.svelte";

  interface Props {
    seats: readonly PublicSeat[];
    talks: TalksView;
    mesh: MediaMesh;
    ontalk: (action: TalkAction) => void;
  }

  const { seats, talks, mesh, ontalk }: Props = $props();
  const titleId = $props.id();
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{tableTexts.moderator[currentLanguage.value]}</h2>
  <PersonTalk person={theModerator} {seats} {talks} {mesh} {ontalk} />
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
</style>
