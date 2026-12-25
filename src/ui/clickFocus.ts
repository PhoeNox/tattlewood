// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export type ButtonClick = MouseEvent & { currentTarget: HTMLElement };

/** Not every browser gives a clicked button the focus, and what it opens returns it there. */
export function focusClicked({ currentTarget }: ButtonClick): void {
  currentTarget.focus();
}
