<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { Life } from "../../table/life";
  import type { ShownVote } from "../../table/shownVote";
  import { droppingKeyRepeats } from "../clickGuards";
  import { roleFontSize } from "./roleFontSize";
  import RoleSummary from "./RoleSummary.svelte";
  import type { ShownTeam } from "./shownTeam";
  import TeamMark from "./TeamMark.svelte";
  import Tip from "./Tip.svelte";
  import { TipTrigger, type TipSide } from "./tipTrigger.svelte";
  import type { ToldRole } from "./toldRole";
  import VoteMark from "./VoteMark.svelte";

  interface Props {
    /** Names the button for assistive technology. */
    label: string;
    role?: string;
    team?: ShownTeam;
    /** Of a Role that is only noted, which a dashed edge tells from one that is known. */
    isNoted?: boolean;
    /** A word below the Role. */
    caption?: string;
    /** Shown instead of the Role, of which only the tip tells then. A click does nothing. */
    vote?: ShownVote;
    /** What the tip beside it tells; without any there is none. */
    told: readonly ToldRole[];
    tipSide: TipSide;
    /** In pixels, as large as what it stands in. */
    size: number;
    life?: Life;
    /** Only where it is one of several to choose from. */
    isChosen?: boolean;
    /** Without it, the disc is no button. */
    onclick?: () => void;
  }

  const {
    label, role, team: roleTeam, isNoted = false, caption, vote, told, tipSide, size,
    life = "alive", isChosen, onclick,
  }: Props = $props();

  const id = $props.id();
  const tipId = `${id}-tip`;
  const anchor = `--${id}-disc`;
  const tip = new TipTrigger();
  const hasTip = $derived(told.length > 0);
  const team = $derived(vote === undefined ? roleTeam : undefined);

  /** Not every browser gives a clicked button the focus, and what it opens returns it here. */
  function click(event: MouseEvent & { currentTarget: HTMLElement }) {
    if (vote !== undefined) return;
    event.currentTarget.focus();
    tip.hide();
    onclick?.();
  }
</script>

{#snippet voteFace()}
  <span class="vote" style:font-size="{size * 0.5}px">
    {#if typeof vote === "number"}
      {vote}
    {:else if vote === "raised"}
      <VoteMark shows="hand" />
    {:else if vote === "none"}
      <span class="no-vote"><VoteMark shows="cross" /></span>
    {/if}
  </span>
{/snippet}

{#snippet roleFace()}
  {#if role}<span
      class="role"
      style:font-size="{roleFontSize(role, size)}px"
    >{role}</span>{/if}{#if caption !== undefined}<span
      class="caption">{caption}</span>{/if}{#if team}<span
      class="team"
      role="img"
      aria-label={team.name}
      title={hasTip ? undefined : team.name}><TeamMark {team} /></span>{/if}
{/snippet}

{#if onclick}
  <button
    type="button"
    class="disc"
    class:noted={isNoted && vote === undefined}
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
    class:chosen={isChosen}
    aria-label={label}
    aria-disabled={vote === undefined ? undefined : true}
    aria-pressed={isChosen}
    aria-describedby={tip.isShown ? tipId : undefined}
    style:--team={team?.colour}
    style:--disc-size="{size}px"
    style:anchor-name={anchor}
    onclick={click}
    onkeydown={droppingKeyRepeats}
    {@attach hasTip && tip.attach}
  >{#if vote === undefined}{@render roleFace()}{:else}{@render voteFace()}{/if}</button>
  {#if tip.isShown}
    <Tip id={tipId} {anchor} side={tipSide} onclose={tip.hide}>
      {#each told as one, index (index)}
        <RoleSummary told={one} />
      {/each}
    </Tip>
  {/if}
{:else}
  <span
    class="disc"
    class:noted={isNoted}
    class:pending-death={life === "pendingDeath"}
    class:dead={life === "dead"}
  >{@render roleFace()}</span>
{/if}

<style>
  .disc {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 3px solid var(--team, var(--disc-edge));
    border-radius: 50%;
    background: var(--disc);
    color: var(--disc-ink);
    line-height: inherit;
    user-select: none;
    -webkit-touch-callout: none;
  }

  button:not([aria-disabled]):hover {
    box-shadow: 0 0 0 2px var(--selection);
  }

  .chosen,
  .chosen:hover {
    box-shadow: 0 0 0 4px var(--selection);
  }

  /* A word that is too long even in the smallest letters breaks. */
  .role {
    max-width: 92%;
    font-family: var(--display);
    font-weight: 600;
    line-height: 1;
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  .vote {
    font-family: var(--display);
    font-weight: 600;
    font-variant-numeric: lining-nums;
    line-height: 1;
  }

  .no-vote {
    display: block;
    opacity: 0.6;
  }

  [aria-disabled] {
    cursor: default;
  }

  .noted {
    border-style: dashed;
  }

  .caption {
    position: absolute;
    bottom: 5%;
    font-size: calc(var(--disc-size) * 0.15);
    font-weight: 700;
    line-height: 1;
  }

  /* Clear of a name of three lines. */
  .team {
    position: absolute;
    top: 1%;
    font-size: calc(var(--disc-size) * 0.18);
    line-height: 1;
  }

  .pending-death {
    border: 4px solid var(--death);
    outline: 2px dotted var(--death);
    outline-offset: 1px;
  }

  /* The edge alone keeps the dark disc from vanishing into the ground, so no Team colours it. */
  .dead {
    border-color: var(--fallen-edge);
    background: var(--fallen);
    color: var(--ink);
  }

  button:focus-visible {
    outline: 3px solid var(--selection);
    outline-offset: 2px;
  }
</style>
