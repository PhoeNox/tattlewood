// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { nothingOfTalks } from "../../talk/talksView";
import { currentLanguage } from "../currentLanguage.svelte";
import { contextOfTalks } from "./pageTalks.fixtures";
import PersonTalk from "./PersonTalk.svelte";

beforeEach(() => currentLanguage.choose("en"));

test("whoever talks with someone else can be asked, also without a direct connection", async () => {
  const user = userEvent.setup();
  const ontalk = vi.fn();
  const context = contextOfTalks({
    talks: {
      ...nothingOfTalks,
      mayAsk: true,
      connected: ["s2", "s3"],
      running: [{ id: "a talk", people: ["s2", "s3"] }],
    },
    seats: [{ id: "s2", playerName: "Ben" }, { id: "s3", playerName: "Clara" }],
    withoutDirectConnection: ["s2"],
    ontalk,
  });
  render(PersonTalk, { props: { person: "s2" }, context });
  expect(screen.getByText("In a Private Talk with Clara")).toBeVisible();
  expect(screen.getByText(/^No direct connection/)).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Ask for a Private Talk" }));

  expect(ontalk).toHaveBeenCalledExactlyOnceWith({ type: "ask", to: "s2" });
});

test("on a page that provides no Private Talks it says what is missing", () => {
  expect(() => render(PersonTalk, { person: "s2" })).toThrow(/providePageTalks/);
});
