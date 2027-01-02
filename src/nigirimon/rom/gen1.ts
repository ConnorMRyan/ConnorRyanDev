// The first generation: Pokémon Red, Blue and Yellow, English versions, for the Game Boy.
import type { Move, Type } from '../engine.ts';
import { build, collect, convertMove, cutOut, LEVEL, range, readColors, Reader, RomError, type Game, type Picture } from './common.ts';
import { bankOf, columnTiles, findNumbered, fixedNames, inBank, listedNames, locate, need, readsWell } from './gameboy.ts';

const SPECIES = 151;
/** The game counts some empty places too. */
const PLACES = 190;
const MOVES = 165;
const MACHINES = 55;

// Red and Blue keep their tables in the same places. Yellow comes second where it differs.
const NAMES = [0x1c21e, 0xe8000];
const MOVE_NAMES = [0xb0000, 0xbc000];
const ORDER = [0x41024, 0x410b1];
const LEARNSETS = [0x3b05c, 0x3b1e5];
const MACHINE_MOVES = [0x13773, 0x1232d];
const PALETTE_NUMBERS = [0x725c8, 0x72921];
/** Red and Blue keep the last creature's stats apart from the others. */
const LAST_STATS = 0x425b;

const TYPE_IDS: Record<number, Type> = {
  0: 'normal', 1: 'fighting', 2: 'flying', 3: 'poison', 4: 'ground', 5: 'rock', 7: 'bug', 8: 'ghost',
  20: 'fire', 21: 'water', 22: 'grass', 23: 'electric', 24: 'psychic', 25: 'ice', 26: 'dragon',
};

/** This game's effect numbers, as the third generation's. Ones with no match are left out. */
const EFFECTS: Record<number, [effect: number, chance?: number]> = {
  0x00: [0], 0x02: [2, 20], 0x03: [3], 0x04: [4, 10], 0x05: [5], 0x06: [6, 10], 0x0a: [10], 0x0b: [11], 0x0c: [12], 0x0d: [13],
  0x10: [34], 0x11: [17], 0x12: [18], 0x13: [19], 0x14: [20], 0x15: [21], 0x1f: [31], 0x20: [1], 0x21: [2, 40], 0x22: [4, 30], 0x24: [6, 30], 0x25: [31],
  0x2a: [42], 0x2d: [45], 0x30: [48], 0x32: [50], 0x33: [51], 0x34: [52], 0x35: [53], 0x38: [32], 0x3a: [58], 0x3b: [59], 0x3c: [60], 0x3d: [61],
  0x42: [66], 0x43: [67], 0x44: [68], 0x45: [69], 0x46: [70], 0x47: [71], 0x4c: [76],
};
const QUICK_ATTACK = 98;
/** Shares an effect with the plain healing moves, but puts its user to sleep. */
export const REST = 156;

/** Reads one bit at a time, highest first. */
class Bits {
  private bit = 0;
  private readonly rom: Reader;
  private at: number;
  constructor(rom: Reader, at: number) {
    this.rom = rom;
    this.at = at;
  }
  next(): number {
    const value = (this.rom.u8(this.at) >> (7 - this.bit)) & 1;
    this.bit = (this.bit + 1) % 8;
    if (this.bit === 0) this.at++;
    return value;
  }
  number(length: number): number {
    let value = 0;
    for (let i = 0; i < length; i++) value = value * 2 + this.next();
    return value;
  }
}

/** One of a picture's two layers: runs of empty pairs of pixels, and pairs spelled out. */
function layer(bits: Bits, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  const pairs = out.length * 4;
  let spelled = bits.next() === 1;
  for (let i = 0; i < pairs; spelled = !spelled) {
    if (!spelled) {
      let length = 1;
      while (bits.next()) if (++length > 16) throw new RomError('A picture isn’t packed the way it should be.');
      i += 2 ** length - 1 + bits.number(length);
      continue;
    }
    for (; i < pairs; i++) {
      const pair = bits.number(2);
      if (!pair) break;
      // Pairs go down a strip two pixels wide, then on to the strip beside it.
      const strip = Math.floor(i / height);
      out[(strip >> 2) * height + (i % height)] |= pair << (6 - 2 * (strip & 3));
    }
  }
  return out;
}

/** Each bit says whether the pixel differs from the one to its left. */
function undoDifferences(plane: Uint8Array, width: number, height: number) {
  for (let y = 0; y < height; y++) {
    let on = 0;
    for (let x = 0; x < width; x++) {
      let out = 0;
      for (let bit = 7; bit >= 0; bit--) {
        on ^= (plane[x * height + y] >> bit) & 1;
        out |= on << bit;
      }
      plane[x * height + y] = out;
    }
  }
}

export function unpackPicture(rom: Reader, at: number): { tiles: number; pixels: Uint8Array } {
  const width = rom.u8(at) >> 4;
  const tiles = rom.u8(at) & 15;
  if (width !== tiles || tiles < 1 || tiles > 7) throw new RomError('A picture has an impossible size.');
  const height = tiles * 8;
  const bits = new Bits(rom, at + 1);
  const first = bits.next();
  const layers: Uint8Array[] = [new Uint8Array(), new Uint8Array()];
  layers[first] = layer(bits, width, height);
  const mode = bits.next() && 1 + bits.next();
  layers[1 - first] = layer(bits, width, height);

  undoDifferences(layers[first], width, height);
  if (mode !== 1) undoDifferences(layers[1 - first], width, height);
  if (mode !== 0) layers[1 - first] = layers[1 - first].map((byte, i) => byte ^ layers[first][i]);

  const planes = new Uint8Array(layers[0].length * 2);
  layers[0].forEach((byte, i) => planes.set([byte, layers[1][i]], i * 2));
  return { tiles, pixels: columnTiles(planes, tiles) };
}

/**
 * Pictures don't say which bank they are in. The game works it out from the creature's place.
 * Only the front has its size recorded, as a check.
 */
function picture(rom: Reader, place: number, address: number, size: number | undefined, colors: Uint8Array): Picture {
  const usual = place === 0x15 ? 1 : place === 0xb6 ? 0xb : place < 0x1f ? 0x9 : place < 0x4a ? 0xa : place < 0x74 ? 0xb : place < 0x99 ? 0xc : 0xd;
  for (const bank of new Set([usual, 1, 0x9, 0xa, 0xb, 0xc, 0xd])) {
    try {
      const at = inBank(bank, address);
      if (size !== undefined && rom.u8(at) !== size) continue;
      const { tiles, pixels } = unpackPicture(rom, at);
      return cutOut(tiles * 8, pixels, colors, size === undefined);
    } catch (error) {
      if (!(error instanceof RomError)) throw error;
    }
  }
  throw new RomError('A picture can’t be found.');
}

/** Moves learned by level 50. Evolutions come first in the list and are skipped. */
function learned(rom: Reader, table: number, index: number): number[] {
  let at = inBank(bankOf(table), rom.u16(table + index * 2));
  for (let i = 0; rom.u8(at) !== 0; i++) {
    if (i > 8 || rom.u8(at) > 3) throw new RomError('An evolution makes no sense.');
    at += rom.u8(at) === 2 ? 4 : 3;
  }
  const moves: number[] = [];
  for (at += 1; rom.u8(at) !== 0; at += 2) {
    if (rom.u8(at + 1) > MOVES || moves.length > 40) throw new RomError('A list of moves makes no sense.');
    if (rom.u8(at) <= LEVEL) moves.push(rom.u8(at + 1));
  }
  return moves;
}

export async function readGen1(bytes: Uint8Array, id: string): Promise<Game> {
  const rom = new Reader(bytes);
  const stats = need(findNumbered(rom, SPECIES - 1, 28), 'stats');
  const moveRows = need(findNumbered(rom, MOVES, 6), 'moves');
  const order = need(locate(ORDER, (at) => new Set(range(0, PLACES - 1).map((i) => rom.u8(at + i)).filter((n) => n >= 1 && n <= SPECIES)).size === SPECIES), 'creatures');
  const names = fixedNames(rom, need(locate(NAMES, (at) => readsWell(fixedNames(rom, at, PLACES, 10))), 'names'), PLACES, 10);
  const moveNames = listedNames(rom, need(locate(MOVE_NAMES, (at) => readsWell(listedNames(rom, at, MOVES))), 'move names'), MOVES);
  const learnsets = need(locate(LEARNSETS, (at) => range(0, PLACES - 1).every((i) => learned(rom, at, i))), 'lists of moves');
  // The game still works without these two.
  const machines = locate(MACHINE_MOVES, (at) => new Set(range(0, MACHINES - 1).map((i) => rom.u8(at + i)).filter((m) => m >= 1 && m <= MOVES)).size === MACHINES);
  const paletteNumbers = locate(PALETTE_NUMBERS, (at) => range(0, SPECIES).every((i) => rom.u8(at + i) < 40));

  const moves = new Map<number, Move>();
  for (const i of range(1, MOVES)) {
    const [, effect, power, type, accuracy, pp] = range(0, 5).map((k) => rom.u8(moveRows + (i - 1) * 6 + k));
    const known = EFFECTS[effect];
    if (!known || i === REST) continue;
    const move = convertMove({
      name: moveNames[i - 1], effect: known[0], power, type: TYPE_IDS[type], pp,
      accuracy: Math.round((accuracy * 100) / 255), chance: known[1] ?? 0, priority: i === QUICK_ATTACK ? 1 : 0,
    });
    if (move) moves.set(i, move);
  }

  return collect(id, range(1, SPECIES), (n) => {
    const place = range(1, PLACES).find((i) => rom.u8(order + i - 1) === n)!;
    let row = stats + (n - 1) * 28;
    if (rom.u8(row) !== n) row = LAST_STATS;
    if (rom.u8(row) !== n) throw new RomError('A creature’s stats are missing.');
    const [, hp, atk, def, spd, spc, one, two] = range(0, 7).map((k) => rom.u8(row + k));
    const palette = paletteNumbers === undefined
      ? new Uint8Array([255, 255, 255, 170, 170, 170, 85, 85, 85, 0, 0, 0])
      : readColors(rom, paletteNumbers + SPECIES + 1 + rom.u8(paletteNumbers + n) * 8, 4);
    const art = {
      front: picture(rom, place, rom.u16(row + 11), rom.u8(row + 10), palette),
      back: picture(rom, place, rom.u16(row + 13), undefined, palette),
    };
    const taught = machines === undefined ? [] : range(0, MACHINES - 1).filter((i) => (rom.u8(row + 20 + (i >> 3)) >> (i & 7)) & 1).map((i) => rom.u8(machines + i));
    const known = [...range(15, 18).map((k) => rom.u8(row + k)), ...learned(rom, learnsets, place - 1), ...taught];
    // Without a chart of its own, a creature uses the first-generation one in the engine.
    return { art, species: build({ id: `${id}${n}`, name: names[place - 1], types: [TYPE_IDS[one], TYPE_IDS[two]], base: { hp, atk, def, spc, spd }, moves: known, art }, moves) };
  });
}
