<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn, type Text } from "../../content/text";
  import type { Snapshot } from "../../table/snapshot";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { lyingOver } from "../lyingOver";
  import { lifeTexts } from "./lifeTexts";
  import ScrollingBox from "./ScrollingBox.svelte";
  import { snapshotMoment } from "./snapshotMoment";
  import { tableTexts } from "./tableTexts";
  import { snapshotSheetTexts as texts } from "./snapshotSheetTexts";

  interface Props {
    snapshot: Snapshot;
    onclose: () => void;
  }

  const { snapshot, onclose }: Props = $props();
  const headingId = $props.id();
  const language = $derived(currentLanguage.value);

  let closeButton = $state<HTMLButtonElement>();

  $effect(() => closeButton?.focus());

  // A Talk Request has to stay answerable while the sheet lies there, so the sheet is not modal and
  // stays open at a click beside it.
  const overThePage = lyingOver({ close: () => onclose(), staysAtClickBeside: true });

  /** The true value, followed by the believed one where it differs. */
  function withBelief(value: Text | undefined, believed: Text | undefined): string {
    const name = value === undefined ? "" : textIn(value, language);
    if (believed === undefined) return name;
    const believedName = textIn(believed, language);
    const belief = tableTexts.believes[language](believedName);
    return name === "" ? belief : `${name}, ${belief}`;
  }
</script>

<dialog open aria-labelledby={headingId} {@attach overThePage}>
  <ScrollingBox>
    <div>
      <header>
        <h2 id={headingId}>{texts.title[language]}</h2>
        <button type="button" bind:this={closeButton} onclick={onclose}>
          {texts.close[language]}
        </button>
      </header>
      <p class="soft">{texts.madeAt[language](snapshotMoment(snapshot, language))}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{texts.name[language]}</th>
            <th scope="col">{texts.role[language]}</th>
            <th scope="col">{texts.team[language]}</th>
            <th scope="col">{texts.life[language]}</th>
            <th scope="col">{texts.markers[language]}</th>
          </tr>
        </thead>
        <tbody>
          {#each snapshot.seats as seat, index (index)}
            <tr
              class:dead={seat.life === "dead"}
              class:pending-death={seat.life === "pendingDeath"}
            >
              <th scope="row">{seat.playerName}</th>
              <td>{withBelief(seat.trueRole, seat.believedRole)}</td>
              <td>{withBelief(seat.team, seat.believedTeam)}</td>
              <td class="life">
                {(seat.life === "alive" ? texts.alive : lifeTexts[seat.life])[language]}
              </td>
              <td>{seat.markers.map((marker) => textIn(marker, language)).join(", ")}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </ScrollingBox>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 4vh 0;
    z-index: 20;
    width: min(960px, 90vw);
    margin: 0 auto;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--panel);
    color: var(--ink);
  }

  div {
    padding: 22px 26px;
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
