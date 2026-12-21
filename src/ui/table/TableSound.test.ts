// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { OtherMedia } from "../../media/mesh";
import { currentLanguage } from "../currentLanguage.svelte";
import TableSound from "./TableSound.svelte";

beforeEach(() => currentLanguage.choose("en"));

const [annas, bens, laterOnes] = ["a", "b", "c"].map((id) => ({ id }) as MediaStream);

function other(name: string, sound?: MediaStream): OtherMedia {
  const connection = sound === undefined ? "connecting" : "connected";
  return { presence: { id: `page of ${name}`, seat: name }, connection, sound };
}

/** What starts to play, in this order, while the browser answers each time like this. */
function browserPlaying(answer: () => Promise<void>) {
  const playing: unknown[] = [];
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    playing.push(this.srcObject);
    return answer();
  });
  return { playing, answerWith: (next: () => Promise<void>) => (answer = next), play };
}

const accept = () => Promise.resolve();
const failWith = (name: string) => () => Promise.reject(new DOMException("no", name));

test("each voice plays by itself, and starts anew only when it is another one", async () => {
  const { playing } = browserPlaying(accept);

  const { rerender } = render(TableSound, { others: [other("Anna", annas), other("Ben"), other("Clara", bens)] });
  expect(playing).toEqual([annas, bens]);

  await rerender({ others: [other("Anna", annas), other("Ben"), other("Clara", bens)] });
  expect(playing).toEqual([annas, bens]);

  await rerender({ others: [other("Clara", laterOnes)] });
  expect(playing).toEqual([annas, bens, laterOnes]);
  expect(document.querySelectorAll("audio")).toHaveLength(1);
  expect(screen.queryByRole("button")).toBeNull();
});

test("when the browser blocks the sound, a button turns on all of it", async () => {
  const { playing, answerWith } = browserPlaying(failWith("NotAllowedError"));
  render(TableSound, { others: [other("Anna", annas), other("Ben", bens)] });

  const button = await screen.findByRole("button", { name: "Turn sound on" });
  currentLanguage.choose("de");
  await vi.waitFor(() => expect(button).toHaveTextContent("Ton einschalten"));
  await userEvent.click(button);
  expect(await screen.findByRole("button")).toBeVisible();

  answerWith(accept);
  playing.length = 0;
  await userEvent.click(screen.getByRole("button"));

  expect(playing).toEqual([annas, bens]);
  expect(screen.queryByRole("button")).toBeNull();
});

test("a voice that is replaced before it could start is no blocked sound", async () => {
  const { play } = browserPlaying(failWith("AbortError"));

  render(TableSound, { others: [other("Anna", annas)] });
  await vi.waitFor(() => expect(play).toHaveBeenCalled());
  await Promise.resolve();

  expect(screen.queryByRole("button")).toBeNull();
});
