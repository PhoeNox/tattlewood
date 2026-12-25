// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync } from "svelte";

/** In pixels; less than this nobody sees. */
const tolerance = 0.5;

/** In pixels, a line of the smallest text in the middle and a gap. */
const hiddenLine = 23;

/** A part of the page as it is laid out; a round one fills the largest disc in its box. */
interface Part {
  readonly name: string;
  readonly box: DOMRect;
  readonly isRound?: boolean;
}

interface SeatParts {
  readonly picture: Part;
  readonly disc: Part;
  readonly written: readonly Part[];
  /** Markers, or the short notes of a Player. */
  readonly tags: readonly Part[];
  readonly plus: readonly Part[];
  readonly signs: readonly Part[];
  /** What stands in the picture for want of a Camera. */
  readonly messages: readonly Part[];
}

const messageSelector = "[role='group'] > :is(p, svg:not(.microphone-off))";

/**
 * Everything at the table that covers something else or is cut off, in words. What opens beside a
 * Seat takes most of the time, so it can be left out.
 */
export function tableFaults(
  { opensSeats, hasWinner }: { opensSeats: boolean; hasWinner: boolean },
): string[] {
  const main = document.querySelector("main")!;
  const middle = main.querySelector<HTMLElement>(".table > .middle")!;
  const seats = [...main.querySelectorAll<HTMLElement>("ol[aria-label] > li")];
  const seatParts = seats.map(partsOf);
  const fixed = fixedParts(main);
  const area = main.getBoundingClientRect();
  return [
    ...seatParts.flatMap((parts, index) => {
      const others = seatParts.filter((_, other) => other !== index);
      return [...ownFaults(parts), ...foreignFaults(parts, others, fixed)];
    }),
    ...pointerFaults(main, seatParts, fixed),
    ...overlaps(
      partsIn(main, `.moderator ${messageSelector}`, "message in the picture"),
      partsIn(main, ".moderator .plate", "the Moderator's name"),
    ),
    ...seatParts.flatMap(allOf).filter(({ box }) => !isWithin(box, area))
      .map(({ name }) => `${name} stands outside the table`),
    ...seatParts.flatMap(plateFaults),
    ...seats.flatMap(roleFaults),
    ...seats.flatMap(coveredFaults),
    ...(opensSeats
      ? [...seats.flatMap(tipFaults), ...picturesWithMenu(main).flatMap(menuFaults)]
      : []),
    ...middleFaults(middle, hasWinner),
  ];
}

/**
 * The standing comes last, and of a tie between long names its last line may be hidden, below a
 * winner its last two. Before a game only what comes ahead of the gathering has to be seen.
 */
function middleFaults(middle: HTMLElement, hasWinner: boolean): string[] {
  const lastSeen = middle.querySelector(".gathering")?.previousElementSibling;
  const hidden = lastSeen
    ? hiddenHeight(lastSeen, middle)
    : middle.scrollHeight - middle.clientHeight;
  const hiddenLines = hasWinner ? 2 : 1;
  const allowed = middle.lastElementChild?.matches(".standing") ? hiddenLines * hiddenLine : 0;
  return hidden > allowed ? [`what is in the middle has to be scrolled by ${hidden} px`] : [];
}

function hiddenHeight(element: Element, middle: HTMLElement): number {
  const { bottom } = element.getBoundingClientRect();
  const hidden = bottom - middle.getBoundingClientRect().bottom;
  return Math.max(0, Math.ceil(hidden));
}

function partsOf(seat: HTMLElement, index: number): SeatParts {
  const all = (selector: string, name: string, isRound = false): Part[] =>
    [...seat.querySelectorAll(selector)].map((element) => ({
      name: `${name} of Seat ${index + 1}`, box: element.getBoundingClientRect(), isRound,
    }));
  const [picture] = all("[role='group']", "picture");
  const [disc] = all(".disc", "disc", true);
  return {
    picture,
    disc,
    written: all(".plate", "name"),
    tags: all(".inner-side .wooden-tag", "tag"),
    plus: all(".inner-side .add", "plus"),
    signs: all(".sign", "sign"),
    messages: all(messageSelector, "message in the picture"),
  };
}

function allOf({ picture, disc, tags, plus, signs }: SeatParts): Part[] {
  return [picture, disc, ...tags, ...plus, ...signs];
}

/** A name plate grows with neither a long name nor a long second line. */
function plateFaults({ picture, written }: SeatParts): string[] {
  return written.filter(({ box }) => !isWithin(box, picture.box))
    .map(({ name }) => `${name} reaches out of its picture`);
}

function partsIn(root: ParentNode, selector: string, name: string): Part[] {
  return [...root.querySelectorAll(selector)]
    .map((element) => ({ name, box: element.getBoundingClientRect() }));
}

/** What stands at the table besides the Seats. */
function fixedParts(main: HTMLElement): Part[] {
  return [
    ...middleParts(main),
    ...partsIn(main, ".moderator [role='group']", "the Moderator's picture"),
    ...partsIn(document, "header button", "a button at the top right"),
    ...partsIn(document, ".tabs button", "a tab"),
    ...partsIn(document, ".drawer:not([hidden])", "a drawer"),
  ];
}

/** As far as they are seen without scrolling. */
function middleParts(main: HTMLElement): Part[] {
  const { bottom } = main.querySelector(".table > .middle")!.getBoundingClientRect();
  return partsIn(main, ".table > .middle > *", "the middle")
    .map(({ name, box: { x, y, width, height } }) => {
      const seen = Math.min(height, bottom - y);
      return { name, box: new DOMRect(x, y, width, seen) };
    })
    .filter(({ box }) => box.height > 0);
}

function ownFaults(
  { picture, disc, written, tags, plus, signs, messages }: SeatParts,
): string[] {
  return [
    ...overlaps(messages, [disc, ...written]),
    ...overlaps([disc, ...signs], [...written, ...tags, ...plus]),
    ...overlaps([...tags, ...plus], [picture, ...written]),
    ...overlaps(tags.slice(0, 1), tags.slice(1)),
    ...overlaps(plus, tags),
  ];
}

function foreignFaults(
  parts: SeatParts, others: readonly SeatParts[], fixed: readonly Part[],
): string[] {
  const foreign = others.flatMap(allOf);
  return overlaps(allOf(parts), [...foreign, ...fixed]);
}

function pointerFaults(
  main: HTMLElement, seats: readonly SeatParts[], fixed: readonly Part[],
): string[] {
  const pointer = main.querySelector(".pointer");
  if (pointer === null) return [];
  // turned, it does not fill the box around it, but always the disc in the middle of that
  const { x, y, width, height } = pointer.getBoundingClientRect();
  const size = (pointer as HTMLElement).offsetHeight;
  const box = new DOMRect(x + (width - size) / 2, y + (height - size) / 2, size, size);
  const pointed = { name: "the Pointer", box, isRound: true };
  return overlaps([pointed], [...seats.flatMap(allOf), ...fixed]);
}

function overlaps(parts: readonly Part[], others: readonly Part[]): string[] {
  return parts.flatMap((part) => others.filter((other) => overlap(part, other))
    .map((other) => `${part.name} lies on ${other.name}`));
}

function overlap(part: Part, other: Part): boolean {
  if (part.isRound && other.isRound) {
    const [a, b] = [part, other].map(({ box }) => ({
      x: box.x + box.width / 2, y: box.y + box.height / 2, radius: box.width / 2,
    }));
    return Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius - tolerance;
  }
  if (part.isRound || other.isRound) {
    const [{ box: round }, { box }] = part.isRound ? [part, other] : [other, part];
    const x = round.x + round.width / 2;
    const y = round.y + round.height / 2;
    const beside = Math.max(box.left - x, 0, x - box.right);
    const above = Math.max(box.top - y, 0, y - box.bottom);
    return Math.hypot(beside, above) < round.width / 2 - tolerance;
  }
  const [a, b] = [part.box, other.box];
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance;
}

function isWithin(box: DOMRect, area: DOMRect): boolean {
  return box.top >= area.top - tolerance
    && box.bottom <= area.bottom + tolerance
    && box.left >= area.left - tolerance
    && box.right <= area.right + tolerance;
}

/** The name of the Role stays on the disc, below the mark of the Team and above the caption. */
function roleFaults(seat: HTMLElement, index: number): string[] {
  const role = seat.querySelector<HTMLElement>(".role");
  if (role === null) return [];
  const box = role.getBoundingClientRect();
  const disc = seat.querySelector(".disc")!.getBoundingClientRect();
  const team = seat.querySelector(".team")?.getBoundingClientRect();
  const caption = seat.querySelector(".caption")?.getBoundingClientRect();
  const faults: string[] = [];
  if (role.scrollWidth > role.clientWidth + 1 || !isWithin(box, disc)) {
    faults.push(`the Role of Seat ${index + 1} is wider than its disc`);
  }
  if (team !== undefined && team.bottom > box.top + 2) {
    faults.push(`the Role of Seat ${index + 1} lies on the mark of the Team`);
  }
  if (caption !== undefined && (caption.top < box.bottom - 2 || !isWithin(caption, disc))) {
    faults.push(`the Role of Seat ${index + 1} lies on the caption, or that leaves the disc`);
  }
  return faults;
}

/** What a disc tells of its Role stands beside it and within the window. */
function tipFaults(seat: HTMLElement, index: number): string[] {
  const disc = seat.querySelector<HTMLElement>("button.disc:has(.role)");
  if (disc === null) return [];
  disc.focus();
  flushSync();
  const tip = seat.querySelector("[role='tooltip']")?.getBoundingClientRect();
  const { x, y, width, height } = disc.getBoundingClientRect();
  disc.blur();
  flushSync();
  const name = `the tip of Seat ${index + 1}`;
  if (tip === undefined) return [`${name} is missing`];
  const page = new DOMRect(0, 0, innerWidth, innerHeight);
  const told = { name, box: tip };
  const round = { name: "its disc", box: new DOMRect(x, y, width, height), isRound: true };
  return [
    ...(isWithin(tip, page) ? [] : [`${name} reaches out of the window`]),
    ...overlaps([told], [round]),
  ];
}

/** Each with its own name, those of the Seats first. */
function picturesWithMenu(main: HTMLElement): { name: string; picture: HTMLElement }[] {
  const ofSeats = [...main.querySelectorAll<HTMLElement>("li > button[aria-expanded]")]
    .map((picture, index) => ({ name: `Seat ${index + 1}`, picture }));
  const ofModerator = [...main.querySelectorAll<HTMLElement>(".moderator button[aria-expanded]")]
    .map((picture) => ({ name: "the Moderator", picture }));
  return [...ofSeats, ...ofModerator];
}

/** The menu stands beside its picture and within the window, also with "Mehr" open. */
function menuFaults({ name, picture }: { name: string; picture: HTMLElement }): string[] {
  picture.click();
  flushSync();
  const menu = document.querySelector<HTMLElement>("[role='region'][popover]");
  if (menu === null) return [`the menu of ${name} is missing`];
  const faults = openMenuFaults(menu, `the menu of ${name}`, picture);
  if (menu.scrollHeight > menu.clientHeight) faults.push(`the menu of ${name} has to be scrolled`);
  const more = [...menu.querySelectorAll("button")]
    .find((button) => button.textContent.includes("Mehr"));
  if (more !== undefined) {
    more.click();
    flushSync();
    faults.push(...openMenuFaults(menu, `"Mehr" of ${name}`, picture));
  }
  picture.click();
  flushSync();
  return faults;
}

function openMenuFaults(menu: HTMLElement, name: string, picture: HTMLElement): string[] {
  const box = menu.getBoundingClientRect();
  const page = new DOMRect(0, 0, innerWidth, innerHeight);
  const opener = { name: "its picture", box: picture.getBoundingClientRect() };
  return [
    ...(isWithin(box, page) ? [] : [`${name} reaches out of the window`]),
    ...(menu.scrollWidth > menu.clientWidth ? [`${name} is cut off at the side`] : []),
    ...overlaps([{ name, box }], [opener]),
  ];
}

/** Asks the browser itself what is on top where something is written. */
function coveredFaults(seat: HTMLElement, index: number): string[] {
  const written = seat.querySelectorAll(".name, .notes, .role, .inner-side button");
  return [...written].filter((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return !seat.contains(hit);
  }).map((element) => `"${element.textContent.trim()}" of Seat ${index + 1} is covered`);
}
