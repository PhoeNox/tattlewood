// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { onTestFinished, vi } from "vitest";

/** Stands in for `animate`, which jsdom lacks, until the test ends. */
export function stubAnimate() {
  const animation = { startTime: null, cancel: () => {} } as unknown as Animation;
  const animate = vi.fn<Element["animate"]>(() => animation);
  Element.prototype.animate = animate;
  onTestFinished(() => void Reflect.deleteProperty(Element.prototype, "animate"));
  return { animate, animation };
}
