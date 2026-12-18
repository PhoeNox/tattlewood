// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render } from "@testing-library/svelte";
import type { HostedRoom } from "../../connection/room";
import { emptyGameStorage } from "../../session/sessions.fixtures";
import ModeratorScreen from "./ModeratorScreen.svelte";

export function renderModerator(room: HostedRoom, storage = emptyGameStorage()) {
  return render(ModeratorScreen, { room, storage, onleave: () => {} });
}
