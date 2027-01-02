// Reads creatures, moves and pictures out of a visitor's own copy of Pokémon Emerald (US, Game Boy Advance).
// It runs entirely in the browser and has no network code. Nothing from the game is stored in this repository.
// The file is untrusted: every read is bounds checked, and a creature that doesn't make sense is skipped.
import { STRUGGLE, TYPES, type Move, type Species, type Stat, type Type } from '../engine.ts';

export class RomError extends Error {}

const MIB = 1024 * 1024;
export const MIN_SIZE = 16 * MIB;
/** The most a Game Boy Advance can address. */
export const MAX_SIZE = 32 * MIB;

/** Where the cartridge appears in the console's memory. Pointers in the file count from here. */
const BASE = 0x08000000;

/** The header holds pointers to these tables. */
const HEADER = { fronts: 0x128, backs: 0x12c, palettes: 0x130, names: 0x144, moveNames: 0x148, stats: 0x1bc, moves: 0x1cc };
/** These tables aren't in the header, so their addresses are fixed. */
const TABLES = { learnsets: 0x32937c, machineFlags: 0x31e898, machineMoves: 0x616040, chart: 0x31ace8, order: 0x31dc82 };

const SPECIES = 411;
const MOVES = 354;
const MACHINES = 58;
const LEVEL = 50;
export const PICTURE_SIZE = 64;

export interface Picture {
  /** One palette index per pixel, row by row. Index 0 is see-through. */
  pixels: Uint8Array;
  /** Sixteen colors, three bytes each. */
  palette: Uint8Array;
}
export interface Art { front: Picture; back: Picture }
export interface Game {
  species: Species[];
  art: Map<string, Art>;
}

/** Reads numbers from the file, and refuses to look outside it. */
class Reader {
  readonly bytes: Uint8Array;
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }
  u8(at: number): number {
    if (!(at >= 0 && at < this.bytes.length)) throw new RomError('The file points outside itself.');
    return this.bytes[at];
  }
  u16(at: number): number {
    return this.u8(at) | (this.u8(at + 1) << 8);
  }
  /** An address in the file. */
  pointer(at: number): number {
    const target = this.u16(at) + this.u16(at + 2) * 0x10000 - BASE;
    if (target < 0 || target >= this.bytes.length) throw new RomError('The file points outside itself.');
    return target;
  }
}

const SYMBOLS: Record<number, string> = { 0x00: ' ', 0x1b: 'é', 0xab: '!', 0xac: '?', 0xad: '.', 0xae: '-', 0xb4: '’', 0xb5: '♂', 0xb6: '♀', 0xba: '/' };

function text(rom: Reader, at: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const c = rom.u8(at + i);
    if (c === 0xff) break;
    if (c >= 0xbb && c <= 0xd4) out += String.fromCharCode(65 + c - 0xbb);
    else if (c >= 0xd5 && c <= 0xee) out += String.fromCharCode(97 + c - 0xd5);
    else if (c >= 0xa1 && c <= 0xaa) out += c - 0xa1;
    else out += SYMBOLS[c] ?? '';
  }
  // The game writes names in capitals.
  return out.trim().toLowerCase().replace(/(^|[ .-])\p{L}/gu, (s) => s.toUpperCase());
}

/** The type numbers the game uses. Number 9 is a placeholder with no matchups. */
const TYPE_IDS: readonly (Type | undefined)[] = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', undefined,
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark',
];

/** Unpacks the console's built-in compression: runs of plain bytes and copies of earlier ones. */
export function unpack(bytes: Uint8Array, at: number, limit: number): Uint8Array {
  const rom = new Reader(bytes);
  if (rom.u8(at) !== 0x10) throw new RomError('A picture isn’t packed the way it should be.');
  const size = rom.u8(at + 1) | (rom.u8(at + 2) << 8) | (rom.u8(at + 3) << 16);
  // Some pictures hold extra frames, so stop once there is enough for one.
  const out = new Uint8Array(Math.min(size, limit));
  let from = at + 4;
  let to = 0;
  while (to < out.length) {
    const flags = rom.u8(from++);
    for (let bit = 7; bit >= 0 && to < out.length; bit--) {
      if (!((flags >> bit) & 1)) {
        out[to++] = rom.u8(from++);
        continue;
      }
      const pair = (rom.u8(from) << 8) | rom.u8(from + 1);
      from += 2;
      const back = (pair & 0xfff) + 1;
      if (back > to) throw new RomError('A picture refers to data before its start.');
      for (let n = (pair >> 12) + 3; n > 0 && to < out.length; n--, to++) out[to] = out[to - back];
    }
  }
  return out;
}

const TILES = PICTURE_SIZE / 8;
const PICTURE_BYTES = (PICTURE_SIZE * PICTURE_SIZE) / 2;

/** Pictures are stored as 8 by 8 tiles, two pixels to a byte. */
function picture(rom: Reader, at: number, palette: Uint8Array): Picture {
  const packed = unpack(rom.bytes, at, PICTURE_BYTES);
  if (packed.length < PICTURE_BYTES) throw new RomError('A picture is too small.');
  const pixels = new Uint8Array(PICTURE_SIZE * PICTURE_SIZE);
  for (let i = 0; i < pixels.length; i++) {
    const tile = Math.floor(i / 64);
    const x = (tile % TILES) * 8 + (i % 8);
    const y = Math.floor(tile / TILES) * 8 + (Math.floor(i / 8) % 8);
    pixels[y * PICTURE_SIZE + x] = (packed[i >> 1] >> (i % 2 ? 4 : 0)) & 15;
  }
  return { pixels, palette };
}

/** Sixteen colors, with five bits for each of red, green and blue. */
function colors(rom: Reader, at: number): Uint8Array {
  const packed = unpack(rom.bytes, at, 32);
  if (packed.length < 32) throw new RomError('A palette is too small.');
  const out = new Uint8Array(48);
  for (let i = 0; i < 16; i++) {
    const c = packed[i * 2] | (packed[i * 2 + 1] << 8);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round((((c >> (5 * k)) & 31) * 255) / 31);
  }
  return out;
}

/** What each defending type does to each attacking one. */
function readChart(rom: Reader): Map<string, number> {
  const chart = new Map<string, number>();
  for (let at = TABLES.chart, rows = 0; rows < 400; at += 3, rows++) {
    const attacker = rom.u8(at);
    if (attacker === 0xff) break;
    // 0xfe marks where the rules that a few moves can switch off begin. They still apply here.
    if (attacker === 0xfe) continue;
    chart.set(`${TYPE_IDS[attacker]}>${TYPE_IDS[rom.u8(at + 1)]}`, rom.u8(at + 2) / 10);
  }
  return chart;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/**
 * Effects that come down to plain damage here. Some lose a side effect this engine doesn't have, such as flinching.
 * Moves that need more than that to be fair, such as ones that charge up or knock out the user, are left out.
 */
const PLAIN = new Set([0, 5, 17, 31, 34, 36, 42, 43, 45, ...range(68, 74), 76, 78, 101, 103, 105, 125, 128, 129, 138, 139, 140, 146, 147, 149, 150, 152, 200, 207]);
const BOOSTS: Record<number, [Stat, number, 'self' | 'foe']> = {
  10: ['atk', 1, 'self'], 11: ['def', 1, 'self'], 12: ['spd', 1, 'self'], 13: ['spc', 1, 'self'], 14: ['res', 1, 'self'],
  18: ['atk', -1, 'foe'], 19: ['def', -1, 'foe'], 20: ['spd', -1, 'foe'], 21: ['spc', -1, 'foe'], 22: ['res', -1, 'foe'],
  50: ['atk', 2, 'self'], 51: ['def', 2, 'self'], 52: ['spd', 2, 'self'], 53: ['spc', 2, 'self'], 54: ['res', 2, 'self'],
  58: ['atk', -2, 'foe'], 59: ['def', -2, 'foe'], 60: ['spd', -2, 'foe'], 61: ['spc', -2, 'foe'], 62: ['res', -2, 'foe'],
  156: ['def', 1, 'self'],
};

/** Turns one of the game's moves into one of ours, or nothing if this engine can't play it fairly. */
function readMove(rom: Reader, at: number, name: string): Move | undefined {
  const [effect, power, typeId, accuracyByte, pp, chance] = range(0, 5).map((i) => rom.u8(at + i));
  const type = TYPE_IDS[typeId];
  const accuracy = accuracyByte === 0 ? 100 : Math.min(100, accuracyByte);
  if (!name || pp === 0) return undefined;

  if (power > 1) {
    const move: Move = { name, pp, type, power, accuracy };
    const first = (rom.u8(at + 7) << 24) >> 24;
    if (first > 0) move.priority = Math.min(first, 5);
    const status = ({ 2: 'poison', 4: 'burn', 6: 'numb', 77: 'poison', 125: 'burn', 152: 'numb', 200: 'burn', 202: 'poison', 209: 'poison' } as const)[effect];
    if (status) return { ...move, inflicts: { status, chance: chance || 10 } };
    if (effect === 3) return { ...move, drain: 0.5 };
    if (effect === 48) return { ...move, recoil: 0.25 };
    if (effect === 198) return { ...move, recoil: 1 / 3 };
    return PLAIN.has(effect) ? move : undefined;
  }
  if (power === 1) return undefined;
  const status = ({ 1: 'sleep', 33: 'poison', 66: 'poison', 67: 'numb', 167: 'burn' } as const)[effect];
  if (status) return { name, pp, inflicts: { status, chance: accuracy } };
  if ([32, 132, 133, 134, 157].includes(effect)) return { name, pp, heal: 0.5 };
  const boost = BOOSTS[effect];
  return boost && { name, pp, boost: { stat: boost[0], by: boost[1], target: boost[2] } };
}

/** Everything a creature could know at level 50, from leveling up and from teaching. */
function knownMoves(rom: Reader, index: number): Set<number> {
  const known = new Set<number>();
  const list = rom.pointer(TABLES.learnsets + index * 4);
  for (let i = 0; i < 64; i++) {
    const entry = rom.u16(list + i * 2);
    if (entry === 0xffff) break;
    if (entry >> 9 <= LEVEL) known.add(entry & 0x1ff);
  }
  for (let i = 0; i < MACHINES; i++) {
    if ((rom.u8(TABLES.machineFlags + index * 8 + (i >> 3)) >> (i & 7)) & 1) known.add(rom.u16(TABLES.machineMoves + i * 2));
  }
  return known;
}

/** Picks up to three attacks of different types and the most useful other move. */
export function chooseMoves(known: readonly Move[], types: readonly Type[], base: Species['base']): Move[] {
  const best = Math.max(base.atk, base.spc);
  const physical = (m: Move) => !['fire', 'water', 'electric', 'grass', 'ice', 'psychic', 'dragon', 'dark'].includes(m.type ?? '');
  const worth = (m: Move) =>
    m.power! * ((m.accuracy ?? 100) / 100) * (m.type && types.includes(m.type) ? 1.5 : 1) * ((physical(m) ? base.atk : base.spc) / best) * (m.recoil ? 0.8 : 1);
  const attacks: Move[] = [];
  for (const m of known.filter((k) => k.power).sort((a, b) => worth(b) - worth(a))) {
    if (attacks.length < 3 && !attacks.some((a) => a.type === m.type)) attacks.push(m);
  }
  const main: Stat = base.atk >= base.spc ? 'atk' : 'spc';
  const use = (m: Move) => {
    if (m.heal) return 10;
    if (m.inflicts) return { sleep: 9, numb: 7, burn: 4, poison: 3 }[m.inflicts.status] * (m.inflicts.chance / 100);
    const { stat, by, target } = m.boost!;
    if (target === 'foe') return Math.abs(by);
    return by * (stat === main ? 3.5 : stat === (main === 'atk' ? 'spc' : 'atk') ? 0.5 : 1.5);
  };
  const others = known.filter((m) => !m.power).sort((a, b) => use(b) - use(a));
  const moves = [...attacks, ...others.slice(0, 4 - attacks.length)];
  return attacks.length ? moves : [...moves.slice(0, 3), { ...STRUGGLE, pp: 20 }];
}

/** Explains what is wrong before reading the whole file, or returns nothing if it looks right. */
export function problemWith(size: number, start: Uint8Array): string | undefined {
  if (start[0] === 0x50 && start[1] === 0x4b) return 'That’s a zip file. Unzip it first, then drop in the .gba file inside.';
  const code = String.fromCharCode(...start.subarray(0xac, 0xb0));
  if (code !== 'BPEE') return 'That isn’t a file this page can read. For now it only understands the US version of Pokémon Emerald for the Game Boy Advance (.gba).';
  if (size < MIN_SIZE) return 'That file is too small to be a complete copy of the game.';
  if (size > MAX_SIZE) return 'That file is too big to be a Game Boy Advance game.';
  return undefined;
}

export function readGame(bytes: Uint8Array): Game {
  const problem = problemWith(bytes.length, bytes.subarray(0, 0xc0));
  if (problem) throw new RomError(problem);
  const rom = new Reader(bytes);
  const at = Object.fromEntries(Object.entries(HEADER).map(([name, where]) => [name, rom.pointer(where)])) as Record<keyof typeof HEADER, number>;
  const chart = readChart(rom);

  const moves = new Map<number, Move>();
  for (let i = 1; i <= MOVES; i++) {
    const move = readMove(rom, at.moves + i * 12, text(rom, at.moveNames + i * 13, 13));
    if (move) moves.set(i, move);
  }

  const found: { order: number; species: Species; art: Art }[] = [];
  for (let i = 1; i <= SPECIES; i++) {
    try {
      const name = text(rom, at.names + i * 11, 11);
      const row = at.stats + i * 28;
      const [hp, atk, def, spd, spc, res, one, two] = range(0, 7).map((k) => rom.u8(row + k));
      const first = TYPE_IDS[one];
      const second = TYPE_IDS[two];
      if (!/[\p{L}\d]/u.test(name) || !first || !second || [hp, atk, def, spd, spc, res].includes(0)) continue;
      const types: Species['types'] = first === second ? [first] : [first, second];
      const base = { hp, atk, def, spc, res, spd };
      const known = [...knownMoves(rom, i)].flatMap((id) => moves.get(id) ?? []);
      const takes = Object.fromEntries(
        TYPES.map((t) => [t, types.reduce((total, own) => total * (chart.get(`${t}>${own}`) ?? 1), 1)]),
      );
      const palette = colors(rom, rom.pointer(at.palettes + i * 8));
      const art = {
        front: picture(rom, rom.pointer(at.fronts + i * 8), palette),
        back: picture(rom, rom.pointer(at.backs + i * 8), palette),
      };
      const order = rom.u16(TABLES.order + (i - 1) * 2);
      found.push({ order, art, species: { id: `e${i}`, name, topping: '', types, base, moves: chooseMoves(known, types, base), takes } });
    } catch (error) {
      // One damaged creature shouldn't spoil the rest.
      if (!(error instanceof RomError)) throw error;
    }
  }
  if (found.length < 12) throw new RomError('That looks like the right game, but its creatures can’t be read. The file may be damaged or heavily modified.');
  found.sort((a, b) => a.order - b.order);
  return { species: found.map((f) => f.species), art: new Map(found.map((f) => [f.species.id, f.art])) };
}
