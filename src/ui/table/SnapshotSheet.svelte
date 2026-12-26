<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn, type Text } from "../../content/text";
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { lyingOver, type LyingOver } from "../lyingOver";
  import { lifeTexts } from "./lifeTexts";
  import { snapshotMoment } from "./snapshotMoment";
  import { tableTexts } from "./tableTexts";
  import { snapshotSheetTexts as texts } from "./snapshotSheetTexts";

  interface Props {
    snapshot: Snapshot;
    onclose: LyingOver["close"];
  }

  const { snapshot, onclose }: Props = $props();
  const headingId = $props.id();

  let closeButton = $state<HTMLButtonElement>();

  $effect(() => closeButton?.focus());

  /** Nor is it modal, because a Talk Request has to stay answerable while it lies there. */
  const overThePage = lyingOver({ close: (by) => onclose(by), staysAtClickBeside: true });

  /** The true value, followed by the believed one where it differs. */
  function withBelief(value: Text | undefined, believed: Text | undefined): string {
    const name = value === undefined ? "" : textIn(value, currentLanguage.value);
    if (believed === undefined) return name;
    const believedName = textIn(believed, currentLanguage.value);
    const belief = tableTexts.believes[currentLanguage.value](believedName);
    return name === "" ? belief : `${name}, ${belief}`;
  }
</script>

<dialog open aria-labelledby={headingId} {@attach overThePage}>
  <header>
    <h2 id={headingId}>{texts.title[currentLanguage.value]}</h2>
    <button type="button" bind:this={closeButton} onclick={() => onclose("user")}>
      {texts.close[currentLanguage.value]}
    </button>
  </header>
  <p class="soft">
    {texts.madeAt[currentLanguage.value](snapshotMoment(snapshot, currentLanguage.value))}
  </p>
  <table>
    <thead>
      <tr>
        <th scope="col">{texts.name[currentLanguage.value]}</th>
        <th scope="col">{texts.role[currentLanguage.value]}</th>
        <th scope="col">{texts.team[currentLanguage.value]}</th>
        <th scope="col">{texts.life[currentLanguage.value]}</th>
        <th scope="col">{texts.markers[currentLanguage.value]}</th>
      </tr>
    </thead>
    <tbody>
      {#each snapshot.seats as seat, index (index)}
        <tr class:dead={seat.life === "dead"} class:pending-death={seat.life === "pendingDeath"}>
          <th scope="row">{seat.playerName}</th>
          <td>{withBelief(seat.trueRole, seat.believedRole)}</td>
          <td>{withBelief(seat.team, seat.believedTeam)}</td>
          <td class="life">
            {(seat.life === "alive" ? texts.alive : lifeTexts[seat.life])[currentLanguage.value]}
          </td>
          <td>{seat.markers.map((marker) => textIn(marker, currentLanguage.value)).join(", ")}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 5vh 0;
    z-index: 20;
    width: min(960px, 90vw);
    max-height: 90vh;
    margin: 0 auto;
    padding: 22px 26px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--panel);
    color: var(--ink);
    overflow-y: auto;
    scrollbar-width: thin;
  }

  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }

  p {
    margin-top: 4px;
  }

  table {
    width: 100%;
    margin-top: 14px;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 6px;
    border-top: 1px solid var(--line);
    text-align: left;
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  thead th {
    border-top: 0;
    color: var(--soft);
    font-weight: 500;
  }

  .dead th {
    text-decoration: line-through;
  }

  .pending-death .life {
    color: var(--death);
    font-weight: 700;
  }
</style>
