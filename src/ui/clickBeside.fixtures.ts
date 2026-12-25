// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { UserEvent } from "@testing-library/user-event";

/** As to select text; the browser then reports a click on what holds both. */
export async function drag(user: UserEvent, from: HTMLElement, to: HTMLElement): Promise<void> {
  await user.pointer([
    { keys: "[MouseLeft>]", target: from },
    { target: to },
    { keys: "[/MouseLeft]", target: to },
  ]);
}
