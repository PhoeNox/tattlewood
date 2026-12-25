<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { Game, Seat } from "../../table/game";
  import {
    furtherMarkers, keyOf, markersOf, offeredMarkers, type Marker,
  } from "../../table/markers";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { currentLanguage } from "../currentLanguage.svelte";
  import TagDialog from "../table/TagDialog.svelte";
  import { markerTags } from "./moderatorSeatLabels";
  import { seatMarkersTexts as texts } from "./seatMarkersTexts";

  interface Props {
    seat: Seat;
    game: Game;
    /** As of a TagDialog. */
    draft: string | undefined;
    onact: (action: ModeratorAction) => void;
    onclose: () => void;
  }

  let { seat, game, draft = $bindable(), onact, onclose }: Props = $props();

  const language = $derived(currentLanguage.value);
  const placed = $derived(markersOf(seat).map(({ text }) => keyOf(text)));
  const inPlay = $derived(offeredMarkers(game));
  const further = $derived(furtherMarkers(game));
  const offered = $derived([
    group(texts.offered[language], inPlay), group(texts.further[language], further),
  ]);

  /** Only those that are not on the Seat already. */
  function group(title: string, markers: readonly Marker[]) {
    const tags = markers
      .filter((marker) => {
        const key = keyOf(marker);
        return !placed.includes(key);
      })
      .map((marker) => ({ text: textIn(marker, language), choose: () => place(marker) }));
    return { title, tags };
  }

  function place(marker: Marker) {
    onact({ type: "placeMarker", seat: seat.id, marker });
  }

  function remove(marker: number) {
    onact({ type: "removeMarker", seat: seat.id, marker });
  }
</script>

<TagDialog
  title={texts.title[language](seat.playerName)}
  tags={markerTags(seat, language)}
  removeName={texts.remove[language]}
  {offered}
  ownLabel={texts.own[language]}
  bind:draft
  advice={texts.secret[language]}
  onadd={place}
  onremove={remove}
  {onclose}
/>
