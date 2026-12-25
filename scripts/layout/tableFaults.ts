// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync } from "svelte";

/** In pixels; less than this nobody sees. */
const tolerance = 0.5;

/** In pixels, a line of the smallest text in the middle and a gap. */
const hiddenLine = 23;

/** In pixels. */
const smallestSymbol = 12;

/** Of small text on its ground. */
const leastContrast = 4.5;

/** A part of the page as it is laid out; a round one fills the largest disc in its box. */
interface Part {
  readonly name: string;
  readonly box: DOMRect;
  readonly isRound?: boolean;
}

interface SeatParts {
  readonly picture: Part;
  readonly disc: Part;
  /** The name plate, and beside a part in a Nomination the line of the notes. */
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
  const besidesMiddle = partsBesidesMiddle(main);
  const fixed = [...middleParts(main), ...besidesMiddle];
  const area = main.getBoundingClientRect();
  return [
    ...seatParts.flatMap((parts, index) => {
      const others = seatParts.filter((_, other) => other !== index);
      return [...ownFaults(parts), ...foreignFaults(parts, others, fixed)];
    }),
    ...pointerFaults(main, seatParts, fixed),
    ...arrowFaults(main, seatParts, besidesMiddle),
    ...moderatorFaults(main),
    ...seatParts.flatMap(allOf).filter(({ box }) => !isWithin(box, area))
      .map(({ name }) => `${name} stands outside the table`),
    ...seatParts.flatMap(plateFaults),
    ...seats.flatMap(symbolFaults),
    ...seats.flatMap(roleFaults),
    ...seats.flatMap(contrastFaults),
    ...seats.flatMap(labelFaults),
    ...seats.flatMap(noteFaults),
    ...seats.flatMap(coveredFaults),
    ...(opensSeats
      ? [...seats.flatMap(tipFaults), ...picturesWithMenu(main).flatMap(menuFaults)]
      : []),
    ...middleFaults(middle, hasWinner),
    ...arrivalFaults(middle),
    ...scrolledDrawerFaults(),
  ];
}

/** Scrolled to its end, a drawer has nothing beneath what stands at the top right. */
function scrolledDrawerFaults(): string[] {
  const drawer = document.querySelector<HTMLElement>(".right .drawer:not([hidden])");
  if (drawer === null) return [];
  drawer.scrollTop = drawer.scrollHeight;
  const buttons = [...document.querySelectorAll<HTMLElement>("header button")];
  const covering = buttons.filter((button) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const [middle, above, below] = [y + height / 2, y + 1, y + height - 1];
    return [above, middle, below].some((at) => document.elementsFromPoint(x + width / 2, at)
      .some((element) => element !== drawer && drawer.contains(element)));
  });
  drawer.scrollTop = 0;
  return covering.length > 0 ? ["the text of the right drawer passes beneath the controls"] : [];
}

/** What stands in the Moderator's picture for want of a Camera is clear of the name. */
function moderatorFaults(main: HTMLElement): string[] {
  const messages = partsIn(main, `.moderator ${messageSelector}`, "message in the picture");
  const name = partsIn(main, ".moderator .plate", "the Moderator's name");
  return overlaps(messages, name);
}

/**
 * The standing comes last, and of a tie between long names its last line may be hidden, below a
 * winner its last two, and twice as much where a death can be revealed before the Vote. Before a
 * game only what comes ahead of the gathering has to be seen.
 */
function middleFaults(middle: HTMLElement, hasWinner: boolean): string[] {
  const lastSeen = middle.querySelector(".gathering")?.previousElementSibling;
  const hidden = lastSeen
    ? hiddenHeight(lastSeen, middle)
    : middle.scrollHeight - middle.clientHeight;
  const isNominated = document.querySelector("main .label") !== null;
  const revealsDeath = [...middle.querySelectorAll("button")]
    .some((button) => button.textContent.includes("aufdecken"));
  const hiddenLines = (hasWinner ? 2 : 1) * (isNominated && revealsDeath ? 2 : 1);
  const allowed = middle.lastElementChild?.matches(".standing") ? hiddenLines * hiddenLine : 0;
  return hidden > allowed ? [`what is in the middle has to be scrolled by ${hidden} px`] : [];
}

/** Of those who wait for a Seat, one can be let in without scrolling, and all are counted. */
function arrivalFaults(middle: HTMLElement): string[] {
  const list = middle.querySelector("ul");
  if (list === null) return [];
  const [first] = partsIn(list, "li", "the first who waits");
  const seen = [middle, list].map((element) => element.getBoundingClientRect());
  const isSeen = seen.every((box) => isWithin(first.box, box));
  const count = partsIn(middle, ".count", "the number of those who wait");
  const isCounted = count.some(({ box }) => isWithin(box, seen[0]));
  return [
    ...(isSeen ? [] : [`${first.name} has to be scrolled to`]),
    ...(isCounted ? [] : ["those who wait are not counted"]),
  ];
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
    written: [...all(".plate", "name"), ...all(".note-line", "line beside the name")],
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

/** Smaller, a symbol cannot be told from another one. */
function symbolFaults(seat: HTMLElement, index: number): string[] {
  const symbols = partsIn(seat, ".in-talk, .disconnected", `a symbol of Seat ${index + 1}`);
  return symbols.filter(({ box }) => Math.min(box.width, box.height) < smallestSymbol)
    .map(({ name }) => `${name} is too small`);
}

function partsIn(root: ParentNode, selector: string, name: string): Part[] {
  return [...root.querySelectorAll(selector)]
    .map((element) => ({ name, box: element.getBoundingClientRect() }));
}

/** What stands at the table besides the Seats and what is in the middle. */
function partsBesidesMiddle(main: HTMLElement): Part[] {
  return [
    ...partsIn(main, ".moderator [role='group']", "the Moderator's picture"),
    ...partsIn(document, "header button", "a button at the top right"),
    ...partsIn(document, ".tabs button", "a tab"),
    ...partsIn(document, ".drawer:not([hidden])", "a drawer"),
  ];
}

function middleParts(main: HTMLElement): Part[] {
  const parts = partsIn(main, ".table > .middle > *", "the middle");
  return seenInMiddle(main, parts);
}

/** Each as long as its text, which most often ends before the edge of the middle. */
function linesInMiddle(main: HTMLElement): Part[] {
  const name = "what is written in the middle";
  const middle = main.querySelector(".table > .middle")!;
  const texts = document.createTreeWalker(middle, NodeFilter.SHOW_TEXT);
  const lines: Part[] = [];
  while (texts.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(texts.currentNode);
    lines.push(...[...range.getClientRects()].map((box) => ({ name, box })));
  }
  const buttons = partsIn(middle, "button", name);
  return seenInMiddle(main, [...lines, ...buttons]);
}

/** As far as they are seen without scrolling. */
function seenInMiddle(main: HTMLElement, parts: readonly Part[]): Part[] {
  const middle = main.querySelector(".table > .middle")!.getBoundingClientRect();
  return parts
    .map(({ name, box: { x, y, width, bottom } }) => {
      const top = Math.max(y, middle.y);
      return { name, box: new DOMRect(x, top, width, Math.min(bottom, middle.bottom) - top) };
    })
    .filter(({ box }) => box.height > 0);
}

function ownFaults(
  { picture, disc, written, tags, plus, signs, messages }: SeatParts,
): string[] {
  const [first, second] = [tags.slice(0, 1), tags.slice(1)];
  return [
    ...overlaps(messages, [disc, ...written]),
    ...overlaps([disc, ...signs], [...written, ...tags, ...plus]),
    ...overlaps([...tags, ...plus], [picture, ...written]),
    ...overlaps(first, second),
    ...overlaps(plus, tags),
  ];
}

function foreignFaults(
  parts: SeatParts, others: readonly SeatParts[], fixed: readonly Part[],
): string[] {
  const own = allOf(parts);
  const foreign = others.flatMap(allOf);
  return overlaps(own, [...foreign, ...fixed]);
}

function pointerFaults(
  main: HTMLElement, seats: readonly SeatParts[], fixed: readonly Part[],
): string[] {
  const pointer = partsIn(main, ".pointer", "the Pointer");
  return overlaps(pointer, [...seats.flatMap(allOf), ...fixed]);
}

/** Lying beneath all else, the arrow covers nothing, but would be hidden itself. */
function arrowFaults(
  main: HTMLElement, seats: readonly SeatParts[], fixed: readonly Part[],
): string[] {
  const [line, head] = [".line", ".head"].map((part) => {
    const path = main.querySelector<SVGPathElement>(`.nomination-arrow ${part}`);
    return pointsOf(path, "the arrow");
  });
  if (line.length === 0) {
    const labels = main.querySelectorAll(".label");
    return labels.length < 2 ? [] : ["there is no arrow between the labels"];
  }
  const others = [...seats.flatMap(allOf), ...fixed, ...linesInMiddle(main)];
  const pointer = partsIn(main, ".pointer", "the Pointer");
  const faults = [...overlaps(line, others), ...overlaps(head, [...others, ...pointer])];
  return [...new Set(faults)];
}

/** Along the path, each as large as a pixel. */
function pointsOf(path: SVGPathElement | null, name: string): Part[] {
  if (path === null) return [];
  const spacing = 3;
  return Array.from({ length: Math.ceil(path.getTotalLength() / spacing) }, (_, index) => {
    const onPath = path.getPointAtLength(index * spacing);
    const toScreen = path.getScreenCTM()!;
    const { x, y } = onPath.matrixTransform(toScreen);
    return { name, box: new DOMRect(x - 0.5, y - 0.5, 1, 1) };
  });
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

/** What a disc shows is readable on it, also where it is greyed out. */
function contrastFaults(seat: HTMLElement, index: number): string[] {
  const shown = seat.querySelector<HTMLElement>(".disc :is(.role, .vote)");
  if (shown === null) return [];
  const disc = shown.closest<HTMLElement>(".disc")!;
  const [ink, ground] = [getComputedStyle(shown).color, getComputedStyle(disc).backgroundColor]
    .map(luminanceOf);
  const contrast = (Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05);
  const isSeeThrough = opacityOf(shown) < 1;
  return isSeeThrough || contrast < leastContrast
    ? [`what the disc of Seat ${index + 1} shows is hard to read`] : [];
}

/** Of an opaque colour, as the Web Content Accessibility Guidelines define it. */
function luminanceOf(colour: string): number {
  const context = document.createElement("canvas").getContext("2d")!;
  context.fillStyle = colour;
  const hexadecimal = context.fillStyle;
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const share = parseInt(hexadecimal.slice(start, start + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function opacityOf(element: Element | null): number {
  if (element === null) return 1;
  return Number(getComputedStyle(element).opacity) * opacityOf(element.parentElement);
}

/** What a Seat is in the Nomination is told in full, within the picture. */
function labelFaults(seat: HTMLElement, index: number): string[] {
  const label = seat.querySelector<HTMLElement>(".label");
  if (label === null) return [];
  const picture = seat.querySelector("[role='group']")!.getBoundingClientRect();
  const box = label.getBoundingClientRect();
  const isCut = label.scrollWidth > label.clientWidth || !isWithin(box, picture);
  return isCut ? [`the label of Seat ${index + 1} is cut off`] : [];
}

/** During a Vote the Role at the name is readable in full, and clear of the disc. */
function noteFaults(seat: HTMLElement, index: number): string[] {
  const notes = seat.querySelector<HTMLElement>("li:has(.vote) .notes");
  if (notes === null) return [];
  const name = `the Role at the name of Seat ${index + 1}`;
  const [role] = partsIn(notes, ":scope > :first-child", name);
  const disc = partsIn(seat, ".disc", "its disc").map((part) => ({ ...part, isRound: true }));
  const line = notes.getBoundingClientRect();
  const isCut = !isWithin(role.box, line);
  return [...(isCut ? [`${role.name} is cut off`] : []), ...overlaps([role], disc)];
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
    const faultsWithMore = openMenuFaults(menu, `"Mehr" of ${name}`, picture);
    faults.push(...faultsWithMore);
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

/** Asks the browser itself which button takes a click where something is written. */
function coveredFaults(seat: HTMLElement, index: number): string[] {
  const written = seat.querySelectorAll(".name, .label, .notes, .role, .vote, .inner-side button");
  return [...written].filter((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    const button = element.closest("button") ?? element;
    return !button.contains(hit);
  }).map((element) => `"${element.textContent.trim()}" of Seat ${index + 1} is covered`);
}
