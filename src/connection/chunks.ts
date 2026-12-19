// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** At up to three bytes a character below the 64 KiB that every browser takes in one message. */
const CHUNK_LENGTH = 16_000;
/** More than a browser can store of a whole game, so that only a hostile peer reaches it. */
export const LONGEST_TEXT = 8_000_000;

const MORE = "+";
const LAST = ".";

/** Parts of a text, each marked with whether more follow. */
export function chunksOf(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (text.length - start > CHUNK_LENGTH) {
    const limit = start + CHUNK_LENGTH;
    const end = splitsCharacter(text, limit) ? limit - 1 : limit;
    chunks.push(MORE + text.slice(start, end));
    start = end;
  }
  return [...chunks, LAST + text.slice(start)];
}

/** Delivers each text once its last chunk is there, and refuses one that grows too long. */
export function chunkReader(
  deliver: (text: string) => void, refuse: () => void, longestText: number,
): (chunk: string) => void {
  let received = "";
  return (chunk) => {
    const text = received + chunk.slice(1);
    const isComplete = chunk.startsWith(LAST);
    received = "";
    if (text.length > longestText) {
      refuse();
    } else if (isComplete) {
      deliver(text);
    } else {
      received = text;
    }
  };
}

/** Half of a surrogate pair would not survive the way to the other side. */
function splitsCharacter(text: string, index: number): boolean {
  return (text.codePointAt(index - 1) ?? 0) > 0xffff;
}
