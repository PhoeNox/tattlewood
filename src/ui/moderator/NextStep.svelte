<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { untrack, type Snippet } from "svelte";
  import type { RoleId } from "../../content/roles";
  import type { TableAction } from "../../session/roomGame";
  import type { Game, Seat } from "../../table/game";
  import { lifeOf } from "../../table/life";
  import type { PublicNomination } from "../../table/nominationView";
  import { comingPhase, phaseThatCounts, stageOf } from "../../table/stage";
  import { isJustAfter } from "../clickGuards";
  import { currentLanguage } from "../currentLanguage.svelte";
  import { phaseName } from "../table/phaseName";
  import { nextStepTexts as texts } from "./nextStepTexts";
  import { roleSetupTexts as setupTexts } from "./roleSetupTexts";
  import { rememberedVotePace } from "./votePaceSetting";

  interface Props {
    game: Game;
    nomination: PublicNomination | undefined;
    /** To be dealt. */
    chosenRoles: readonly RoleId[];
    /** Above the steps, which move when it comes or goes. */
    isTimerShown: boolean;
    onact: (action: TableAction) => void;
    /** Only while the nominee is being picked. */
    oncancelpicking?: () => void;
    /**
     * Buttons for what can be done at any time, after the steps. They move with them, so one whose
     * click must not be a stray one goes through `unlessJustMoved`.
     */
    children: Snippet<[unlessJustMoved: (action: () => void) => void]>;
  }

  interface Step {
    readonly label: string;
    readonly title?: string;
    readonly isDue?: boolean;
    /** Why it is not possible yet. */
    readonly obstacle?: string;
    readonly take: () => void;
  }

  const {
    game, nomination, chosenRoles, isTimerShown, onact, oncancelpicking, children,
  }: Props = $props();

  const language = $derived(currentLanguage.value);

  const steps = $derived.by((): Step[] => {
    if (oncancelpicking) {
      return [{ label: texts.cancel[language], take: oncancelpicking }, ...revealing()];
    }
    if (stageOf(game).kind === "preparing") return [...showing(), dealing()];
    if (nomination === undefined || nomination.state === "closed") {
      return [...revealing({ isDue: true }), ...beginning()];
    }
    const deaths = nomination.state === "entered" ? revealing() : [];
    return [voting(nomination), {
      label: texts.cancel[language], take: () => onact({ type: "cancelNomination" }),
    }, ...deaths];
  });

  const isDealt = $derived(game.seats.some(({ trueRole }) => trueRole !== undefined));

  function showing(): Step[] {
    if (!isDealt) return [];
    return [{
      label: texts.show[language], title: setupTexts.showAdvice[language], isDue: true,
      take: () => onact({ type: "showRoles" }),
    }];
  }

  function dealing(): Step {
    return {
      label: texts[isDealt ? "dealAgain" : "deal"][language],
      title: setupTexts.dealAdvice[language],
      obstacle: chosenRoles.length === 0 ? texts.chooseFirst[language] : undefined,
      isDue: !isDealt,
      take: () => onact({ type: "dealRoles", roles: chosenRoles }),
    };
  }

  /**
   * By night none is due yet, and only the menu of its Seat reveals one. In a Nomination the Vote
   * is due first, and while that runs none is offered: whoever is dead when it closes has spent
   * the Last Vote on a hand raised while still alive to the table.
   */
  function revealing({ isDue = false } = {}): Step[] {
    const pending = game.seats.filter((seat) => lifeOf(seat) === "pendingDeath");
    if (phaseThatCounts(game)?.kind !== "day" || pending.length === 0) return [];
    const names = pending.map(({ playerName }) => playerName);
    return [{
      label: pending.length === 1
        ? texts.revealOne[language](names[0])
        : texts.revealAll[language](pending.length),
      title: pending.length === 1 ? undefined : names.join(", "),
      isDue,
      take: () => pending.forEach(reveal),
    }];
  }

  function reveal({ id }: Seat) {
    onact({ type: "changeLife", seat: id, life: "dead" });
  }

  function beginning(): Step[] {
    const coming = phaseThatCounts(game) && comingPhase(game);
    if (coming === undefined) return [];
    const name = phaseName(coming, language);
    const label = texts.begin[language](name);
    return [{ label, take: () => onact({ type: "nextPhase" }) }];
  }

  function startVote() {
    const pace = rememberedVotePace();
    onact({ type: "startVote", pace });
  }

  function voting({ state, timetable }: PublicNomination): Step {
    if (state === "entered") {
      return {
        label: texts.startVote[language], title: texts.changeVotes[language], isDue: true,
        take: startVote,
      };
    }
    if (timetable !== undefined) {
      return {
        label: texts.endPointer[language],
        title: `${texts.pointerRuns[language]}\n${texts.changeVotes[language]}`,
        take: () => onact({ type: "abortVote" }),
      };
    }
    return {
      label: texts.closeVote[language], title: texts.changeVotes[language], isDue: true,
      take: () => onact({ type: "closeVote" }),
    };
  }

  let row: HTMLElement;
  const offered = $derived(steps.map(({ label }) => label).join("\n"));
  /** Stays the same for as long as each button stays where it is. */
  const placing = $derived(`${isTimerShown}\n${offered}`);
  let placedBefore = untrack(() => placing);
  let pausedSince = -Infinity;
  let hadFocus = false;

  $effect.pre(() => {
    if (placing === placedBefore) return;
    placedBefore = placing;
    pausedSince = Date.now();
    hadFocus = row.contains(document.activeElement);
  });

  // the button that had it may be gone, with a step taken or a Pointer at its end
  $effect(() => {
    void placing;
    if (hadFocus && document.activeElement === document.body) row.querySelector("button")?.focus();
    hadFocus = false;
  });

  function unlessJustMoved(action: () => void) {
    if (!isJustAfter(pausedSince)) action();
  }

  function take(step: Step) {
    if (isJustAfter(pausedSince)) return;
    // also for a step that stays offered, such as dealing again
    pausedSince = Date.now();
    step.take();
  }
</script>

<div bind:this={row}>
  {#each steps as step (step.label)}
    <button
      type="button"
      class:due={step.isDue}
      title={step.title}
      disabled={step.obstacle !== undefined}
      onclick={() => take(step)}
    >
      {step.label}
    </button>
  {/each}
  {@render children(unlessJustMoved)}
</div>
{#each steps as { label, obstacle } (label)}
  {#if obstacle}
    <p class="soft">{obstacle}</p>
  {/if}
{/each}

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
  }

  div :global(button) {
    font-size: 16px;
    overflow-wrap: anywhere;
  }

  p {
    font-size: 15px;
    line-height: var(--told-line-height, inherit);
  }

  :global(.low) div :global(button) {
    padding: 2px 4px;
    font-size: 14px;
  }
</style>
