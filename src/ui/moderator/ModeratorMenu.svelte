<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import type { ModeratorSession } from "../../session/moderatorSession";
  import { stageOf } from "../../table/stage";
  import LanguageSwitch from "../LanguageSwitch.svelte";
  import ShortcutList from "../table/ShortcutList.svelte";
  import ChatSettings from "./ChatSettings.svelte";
  import GameEnd from "./GameEnd.svelte";
  import InvitationPanel from "./InvitationPanel.svelte";
  import LeaveRoom from "./LeaveRoom.svelte";
  import TurnRelaySettings from "./TurnRelaySettings.svelte";
  import VotePaceSettings from "./VotePaceSettings.svelte";

  interface Props {
    session: ModeratorSession;
    onleave: () => void;
  }

  const { session, onleave }: Props = $props();
  const { game } = $derived(session);
  const stage = $derived(stageOf($game));
</script>

<!-- Before a game it stands in the middle of the table. -->
{#if stage.kind === "running"}
  <InvitationPanel invitation={session.invitation} />
{/if}
<LanguageSwitch />
<ShortcutList />
<ChatSettings settings={$game.chatSettings} onact={session.act} />
<VotePaceSettings />
<TurnRelaySettings />
{#if stage.kind === "running"}
  <GameEnd game={$game} rulebook={stage.rulebook} onact={session.act} />
{/if}
<LeaveRoom {onleave} />
