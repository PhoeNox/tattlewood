// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import { currentLanguage } from "../currentLanguage.svelte";
import { layoutOf } from "./circleLayout.fixtures";
import SeatToken from "./SeatToken.svelte";

beforeEach(() => currentLanguage.choose("en"));

const [place] = layoutOf(4, "1280x720").seats;

test.each([
  { room: "a line", noteLine: place.noteLine },
  { room: "no line", noteLine: undefined },
])("with $room for the notes beside a part in a Nomination, the button tells them once", ({ noteLine }) => {
  render(SeatToken, {
    place: { ...place, noteLine }, playerName: "Anna", part: "nominator",
    labels: { told: [], notes: ["Tide Reader"] }, onselect: () => undefined,
    tagging: {
      addName: "Add", removeName: () => "Remove",
      onopen: () => undefined, onremove: () => undefined,
    },
  });

  const button = screen.getByRole("button", { name: /^Anna/ });
  expect(button.textContent.match(/Tide Reader/g)).toHaveLength(1);
  expect(button).toHaveAccessibleName(/^Anna\s*nominates\s*Tide Reader$/);
  expect(button).not.toHaveAccessibleDescription();
  expect(screen.getAllByTitle("Tide Reader")).toHaveLength(1);
});
