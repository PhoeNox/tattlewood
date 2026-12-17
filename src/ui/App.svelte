<!-- SPDX-FileCopyrightText: 2026 Thomas Eggerling -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<script lang="ts">
  import { createRoomIdentity, readInvitation } from "../connection/invitation";
  import { hostRoom, joinRoom } from "../connection/nostrRoom";
  import type { HostedRoom } from "../connection/room";
  import { currentLanguage } from "./currentLanguage.svelte";
  import DamagedInvitation from "./join/DamagedInvitation.svelte";
  import JoinScreen from "./join/JoinScreen.svelte";
  import LanguageSwitch from "./LanguageSwitch.svelte";
  import ModeratorScreen from "./moderator/ModeratorScreen.svelte";
  import { rememberedTurnRelay } from "./moderator/turnRelaySetting";
  import StartScreen from "./start/StartScreen.svelte";
  import StorageNotice from "./StorageNotice.svelte";

  let address = $state(location.href);
  let hostedRoom = $state.raw<HostedRoom>();
  const invitation = $derived(readInvitation(address));

  currentLanguage.restore();

  function openRoom() {
    const identity = createRoomIdentity();
    hostedRoom = hostRoom(identity, location.href, rememberedTurnRelay);
  }

  function followAddress() {
    address = location.href;
    if (invitation?.accepted && address !== hostedRoom?.invitation) {
      hostedRoom = undefined;
    }
  }

  $effect(() => {
    document.documentElement.lang = currentLanguage.value;
  });
</script>

<svelte:window onhashchange={followAddress} />

<header>
  <LanguageSwitch />
</header>
{#if hostedRoom !== undefined}
  <ModeratorScreen room={hostedRoom} />
{:else if invitation === undefined}
  <StartScreen onopenroom={openRoom} />
{:else if invitation.accepted}
  {@const content = invitation.content}
  {#key address}
    <JoinScreen openRoom={() => joinRoom(content)} />
  {/key}
{:else}
  <DamagedInvitation />
{/if}
<StorageNotice />

<style>
  header {
    position: absolute;
    top: 16px;
    right: 16px;
  }
</style>
