// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { currentLanguage } from "../currentLanguage.svelte";
import { layoutOf } from "./circleLayout.fixtures";
import SeatToken from "./SeatToken.svelte";
import { noClicks, plainSeat } from "./shownSeat.fixtures";

beforeEach(() => currentLanguage.choose("en"));

const [place] = layoutOf(4, "1280x720").seats;

test("without a line for the notes beside a part in a Nomination, the button still tells them once", () => {
  const anna = plainSeat({ playerName: "Anna" });
  render(SeatToken, {
    place: { ...place, noteLine: undefined }, id: "s1", clicks: noClicks,
    shown: { ...anna, part: "nominator", notes: ["Tide Reader"] },
  });

  const button = screen.getByRole("button", { name: /^Anna/ });
  expect(button.textContent.match(/Tide Reader/g)).toHaveLength(1);
  expect(button).toHaveAccessibleName(/^Anna\s*nominates\s*Tide Reader$/);
  expect(button).not.toHaveAccessibleDescription();
  expect(screen.getAllByTitle("Tide Reader")).toHaveLength(1);
});
