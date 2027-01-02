// The second generation: Pokémon Gold, Silver and Crystal, English versions, for the Game Boy Color.
import type { Move, Type } from '../engine.ts';
import { build, collect, convertMove, cutOut, LEVEL, modernChart, range, readColors, Reader, RomError, type Game, type Picture } from './common.ts';
import { BANK, bankOf, columnTiles, findNumbered, fixedNames, inBank, listedNames, locate, need, readsWell } from './gameboy.ts';
import { REST } from './gen1.ts';

const SPECIES = 251;
const MOVES = 251;
const MACHINES = 57;
/** This creature has a picture for each letter, kept somewhere else. */
const LETTERS = 201;

// Crystal first, then Gold and Silver.
const NAMES = [0x53384, 0x1b0b74];
const MOVE_NAMES = [0x1c9f29, 0x1b1574];
const LEARNSETS = [0x425b1, 0x427bd];
const MACHINE_MOVES = [0x1167a, 0x11a66];
const PALETTES = [0xa8ce, 0xad45];
const PICTURES = [0x120000, 0x48000];
const LETTER_PICTURES = [0x124000, 0x7c000];

const TYPE_IDS: Record<number, Type> = {
  0: 'normal', 1: 'fighting', 2: 'flying', 3: 'poison', 4: 'ground', 5: 'rock', 7: 'bug', 8: 'ghost', 9: 'steel',
  20: 'fire', 21: 'water', 22: 'grass', 23: 'electric', 24: 'psychic', 25: 'ice', 26: 'dragon', 27: 'dark',
};
/** Goes first. The other effect numbers are the same as the third generation's. */
const FIRST = 103;

/** Unpacks this generation's compression, which mixes plain bytes, runs and copies of earlier ones. */
export function unpackGen2(rom: Reader, start: number, limit: number): Uint8Array {
  const out = new Uint8Array(limit);
  let at = start;
  let to = 0;
  const put = (byte: number) => {
    if (to < limit) out[to] = byte;
    to++;
  };
  while (to < limit) {
    const byte = rom.u8(at++);
    if (byte === 0xff) break;
    let command = byte >> 5;
    let length = (byte & 31) + 1;
    if (command === 7) {
      command = (byte >> 2) & 7;
      length = ((byte & 3) << 8) + rom.u8(at++) + 1;
    }
    if (command === 0) {
      for (let i = 0; i < length; i++) put(rom.u8(at++));
    } else if (command === 1) {
      const value = rom.u8(at++);
      for (let i = 0; i < length; i++) put(value);
    } else if (command === 2) {
      const pair = [rom.u8(at++), rom.u8(at++)];
      for (let i = 0; i < length; i++) put(pair[i % 2]);
    } else if (command === 3) {
      for (let i = 0; i < length; i++) put(0);
    } else {
      const offset = rom.u8(at++);
      const from = offset & 0x80 ? to - (offset & 0x7f) - 1 : (offset << 8) | rom.u8(at++);
      for (let i = 0; i < length; i++) {
        const source = command === 6 ? from - i : from + i;
        if (source < 0 || source >= to) throw new RomError('A picture refers to data before its start.');
        let value = out[source] ?? 0;
        // One kind of copy also flips each byte, for the mirrored half of a picture.
        if (command === 5) value = range(0, 7).reduce((flipped, bit) => flipped | (((value >> bit) & 1) << (7 - bit)), 0);
        put(value);
      }
    }
  }
  return out.subarray(0, Math.min(to, limit));
}

/** The pictures moved after these numbers were written down, and the game corrects for it as it reads them. */
function pictureBank(bank: number, crystal: boolean): number {
  if (crystal) return bank + 0x36;
  return ({ 0x13: 0x1f, 0x14: 0x20, 0x1f: 0x2e } as Record<number, number>)[bank] ?? bank;
}

function picture(rom: Reader, at: number, crystal: boolean, tiles: number, colors: Uint8Array, behind = false): Picture {
  const from = inBank(pictureBank(rom.u8(at), crystal), rom.u16(at + 1));
  const planes = unpackGen2(rom, from, tiles * tiles * 16);
  if (planes.length < tiles * tiles * 16) throw new RomError('A picture is too small.');
  return cutOut(tiles * 8, columnTiles(planes, tiles), colors, behind);
}

/** Moves learned by level 50. Evolutions come first in the list and are skipped. */
function learned(rom: Reader, table: number, index: number): number[] {
  let at = inBank(bankOf(table), rom.u16(table + index * 2));
  for (let i = 0; rom.u8(at) !== 0; i++) {
    if (i > 8 || rom.u8(at) > 5) throw new RomError('An evolution makes no sense.');
    at += rom.u8(at) === 5 ? 4 : 3;
  }
  const moves: number[] = [];
  for (at += 1; rom.u8(at) !== 0; at += 2) {
    if (rom.u8(at + 1) > MOVES || moves.length > 40) throw new RomError('A list of moves makes no sense.');
    if (rom.u8(at) <= LEVEL) moves.push(rom.u8(at + 1));
  }
  return moves;
}

export async function readGen2(bytes: Uint8Array, id: string): Promise<Game> {
  const rom = new Reader(bytes);
  const crystal = id === 'crystal';
  const own = (list: readonly number[]) => list[crystal ? 0 : 1];
  const stats = need(findNumbered(rom, SPECIES, 32), 'stats');
  const moveRows = need(findNumbered(rom, MOVES, 7), 'moves');
  const names = fixedNames(rom, need(locate(NAMES, (at) => readsWell(fixedNames(rom, at, SPECIES, 10))), 'names'), SPECIES, 10);
  const moveNames = listedNames(rom, need(locate(MOVE_NAMES, (at) => readsWell(listedNames(rom, at, MOVES))), 'move names'), MOVES);
  const learnsets = need(locate(LEARNSETS, (at) => range(0, SPECIES - 1).every((i) => learned(rom, at, i))), 'lists of moves');
  const machines = locate(MACHINE_MOVES, (at) => new Set(range(0, MACHINES - 1).map((i) => rom.u8(at + i)).filter((m) => m >= 1 && m <= MOVES)).size === MACHINES);
  if (rom.bytes.length < own(PICTURES) + BANK) throw new RomError('That file is too small to be a complete copy of the game.');

  const percent = (byte: number) => Math.round((byte * 100) / 255);
  const moves = new Map<number, Move>();
  for (const i of range(1, MOVES)) {
    const [, effect, power, type, accuracy, pp, chance] = range(0, 6).map((k) => rom.u8(moveRows + (i - 1) * 7 + k));
    if (i === REST) continue;
    const move = convertMove({
      name: moveNames[i - 1], effect, power, type: TYPE_IDS[type], pp,
      accuracy: percent(accuracy), chance: percent(chance), priority: effect === FIRST ? 1 : 0,
    });
    if (move) moves.set(i, move);
  }

  return collect(id, range(1, SPECIES), (n) => {
    const row = stats + (n - 1) * 32;
    const [, hp, atk, def, spd, spc, res, one, two] = range(0, 8).map((k) => rom.u8(row + k));
    const tiles = rom.u8(row + 17) & 15;
    if (tiles < 5 || tiles > 7) throw new RomError('A picture has an impossible size.');
    // White and black are always the same, and each creature adds two colors of its own.
    const palette = new Uint8Array(12).fill(255, 0, 3);
    palette.set(readColors(rom, own(PALETTES) + n * 8, 2), 3);
    const pictures = n === LETTERS ? own(LETTER_PICTURES) : own(PICTURES) + (n - 1) * 6;
    const art = {
      front: picture(rom, pictures, crystal, tiles, palette),
      back: picture(rom, pictures + 3, crystal, 6, palette, true),
    };
    const taught = machines === undefined ? [] : range(0, MACHINES - 1).filter((i) => (rom.u8(row + 24 + (i >> 3)) >> (i & 7)) & 1).map((i) => rom.u8(machines + i));
    const known = [...learned(rom, learnsets, n - 1), ...taught];
    return { art, species: build({ id: `${id}${n}`, name: names[n - 1], types: [TYPE_IDS[one], TYPE_IDS[two]], base: { hp, atk, def, spc, res, spd }, moves: known, art }, moves, modernChart) };
  });
}
