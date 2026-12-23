<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { textIn } from "../../content/text";
  import type { Game } from "../../table/game";
  import type { ModeratorAction } from "../../table/moderatorAction";
  import { tonightsOrder, type NightStep } from "../../table/nightOrder";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { nameOf } from "../table/nameOf";
  import { nightOrderTexts as texts } from "./nightOrderTexts";

  const { game, onact }: { game: Game; onact: (action: ModeratorAction) => void } = $props();

  const headingId = $props.id();
  const steps = $derived(tonightsOrder(game));
  const current = $derived(steps.findIndex((step) => !step.ticked));

  function wokenName({ entry: { wakes } }: NightStep): string | undefined {
    if (wakes === undefined) return undefined;
    if ("role" in wakes) return nameOf(game.roleSet?.roles, wakes.role, currentLanguage.value);
    if ("team" in wakes) return nameOf(game.rulebook?.teams, wakes.team, currentLanguage.value);
    return nameOf(game.rulebook?.roleTypes, wakes.roleType, currentLanguage.value);
  }

  function seatNames({ entry, seats }: NightStep): string | undefined {
    if (entry.wakes === undefined) return undefined;
    if (seats.length === 0) return texts.notInPlay[currentLanguage.value];
    const woken = game.seats.filter((seat) => seats.includes(seat.id));
    return woken.map((seat) => seat.playerName).join(", ");
  }
</script>

<section aria-labelledby={headingId}>
  <h2 id={headingId}>{texts.nightOrder[currentLanguage.value]}</h2>
  <ol>
    {#each steps as step, index (index)}
      <li>
        <button
          type="button"
          aria-pressed={step.ticked}
          aria-current={index === current ? "step" : undefined}
          onclick={() => onact({ type: "tickNightEntry", entry: index, ticked: !step.ticked })}
        >
          <span aria-hidden={step.ticked}>{step.ticked ? "✓" : index + 1}</span>
          <span>
            {#if step.entry.wakes !== undefined}
              <strong>{wokenName(step)}</strong>
              {seatNames(step)}
              <br />
            {/if}
            <span class="soft">{textIn(step.entry.hint, currentLanguage.value)}</span>
          </span>
        </button>
      </li>
    {/each}
  </ol>
</section>

<style>
  section {
    display: grid;
    gap: 10px;
    min-width: 0;
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  button {
    display: grid;
    grid-template-columns: 24px 1fr;
    gap: 8px;
    width: 100%;
    padding: 9px 8px;
    border: 0;
    background: none;
    text-align: left;
    overflow-wrap: anywhere;
  }

  button:hover {
    background: var(--raised);
  }

  [aria-current="step"] {
    background: var(--lantern);
    color: var(--lantern-ink);
  }

  [aria-current="step"]:hover {
    background: var(--lantern);
  }

  [aria-current="step"] .soft {
    color: inherit;
  }

  [aria-pressed="true"] {
    opacity: 0.6;
  }

  .soft {
    font-size: 15px;
  }
</style>
