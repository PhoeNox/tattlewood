// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { layoutOf } from "./circleLayout.fixtures";
import { placeBeside } from "./placeBeside";

test("the line for notes only makes room for a symbol in the pictures that show one", () => {
  const [seat] = layoutOf(4, "1280x720").seats;
  const besideSymbol = { left: 0, top: 0, width: 40, height: 15 };
  const place = { ...seat, noteLineBesideSymbol: besideSymbol };

  const withoutSymbol = placeBeside({ away: false, disconnected: false }, place);
  const whileAway = placeBeside({ away: true, disconnected: false }, place);
  const whileDisconnected = placeBeside({ away: false, disconnected: true }, place);

  expect(withoutSymbol.noteLine).toEqual(seat.noteLine);
  expect(whileAway.noteLine).toEqual(besideSymbol);
  expect(whileDisconnected.noteLine).toEqual(besideSymbol);
});
