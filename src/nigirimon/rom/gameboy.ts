// What the first two generations share: the Game Boy's memory banks, its text, and finding tables.
import { Reader, RomError, titleCase } from './common.ts';

export const BANK = 0x4000;

/** An address inside a bank, as a place in the file. Every bank but the first appears at 0x4000. */
export function inBank(bank: number, address: number): number {
  if (address < BANK || address >= 2 * BANK) throw new RomError('The file points outside itself.');
  return bank * BANK + address - BANK;
}
export const bankOf = (at: number) => Math.floor(at / BANK);

const SYMBOLS: Record<number, string> = {
  0x7f: ' ', 0x9a: '(', 0x9b: ')', 0x9c: ':', 0xba: 'é', 0xbb: '’d', 0xbc: '’l', 0xbd: '’s', 0xbe: '’t', 0xbf: '’v',
  0xe0: '’', 0xe3: '-', 0xe6: '?', 0xe7: '!', 0xe8: '.', 0xef: '♂', 0xf5: '♀',
};
const END = 0x50;

function letter(c: number): string | undefined {
  if (c >= 0x80 && c <= 0x99) return String.fromCharCode(65 + c - 0x80);
  if (c >= 0xa0 && c <= 0xb9) return String.fromCharCode(97 + c - 0xa0);
  if (c >= 0xf6) return String(c - 0xf6);
  return SYMBOLS[c];
}

/** Reads a name, and where it stops. */
export function readText(rom: Reader, at: number, limit: number): { name: string; next: number } {
  let name = '';
  for (let i = 0; i < limit; i++) {
    const c = rom.u8(at + i);
    if (c === END) return { name: titleCase(name), next: at + i + 1 };
    name += letter(c) ?? '\u0000';
  }
  return { name: titleCase(name), next: at + limit };
}

const clean = (name: string) => name.length >= 2 && !name.includes('\u0000');

/** Names that all take up the same space. */
export const fixedNames = (rom: Reader, at: number, count: number, width: number) =>
  Array.from({ length: count }, (_, i) => readText(rom, at + i * width, width).name);

/** Names of any length, one after another. */
export function listedNames(rom: Reader, at: number, count: number): string[] {
  const names: string[] = [];
  for (let next = at; names.length < count; ) {
    const read = readText(rom, next, 20);
    names.push(read.name);
    next = read.next;
  }
  return names;
}

/** Whether nearly everything in a list reads as a name, which random data wouldn't. */
export const readsWell = (names: readonly string[]) => names.filter(clean).length >= names.length * 0.9;

const attempt = (test: (at: number) => boolean, at: number) => {
  try {
    return test(at);
  } catch (error) {
    if (error instanceof RomError) return false;
    throw error;
  }
};

/** Picks the first address that holds what it should. Versions of a game keep the same table in different places. */
export function locate(candidates: readonly number[], test: (at: number) => boolean): number | undefined {
  return candidates.find((at) => attempt(test, at));
}

/** Finds a table whose rows begin 1, 2, 3 and so on, wherever it is. */
export function findNumbered(rom: Reader, rows: number, width: number): number | undefined {
  const { bytes } = rom;
  for (let at = 0; at + rows * width <= bytes.length; at++) {
    let i = 0;
    while (i < rows && bytes[at + i * width] === i + 1) i++;
    if (i === rows) return at;
  }
  return undefined;
}

export function need(at: number | undefined, what: string): number {
  if (at === undefined) throw new RomError(`That looks like the right game, but its ${what} aren’t where they should be. It may be another region’s version, or a modified copy.`);
  return at;
}

/** Two bits to a pixel, split over two bytes a row, in tiles that run down each column first. */
export function columnTiles(planes: Uint8Array, tiles: number): Uint8Array {
  const size = tiles * 8;
  const pixels = new Uint8Array(size * size);
  for (let i = 0; i < pixels.length; i++) {
    const x = i % size;
    const y = Math.floor(i / size);
    const at = ((x >> 3) * size + y) * 2;
    const bit = 7 - (x & 7);
    pixels[i] = ((planes[at] >> bit) & 1) | (((planes[at + 1] >> bit) & 1) << 1);
  }
  return pixels;
}
