// Shared by the readers for each game: safe reading, unpacking, and turning what a game holds into our own shapes.
// Files are untrusted. Every read is bounds checked, and nothing here can reach the network.
import { isSpecial, STRUGGLE, TYPES, type Move, type Species, type Stat, type Type } from '../engine.ts';

export class RomError extends Error {}

/** Battles are at this level, so later moves are out of reach. */
export const LEVEL = 50;

export interface Picture {
  /** Width and height in pixels. */
  size: number;
  /** One palette index per pixel, row by row. Index 0 is see-through. */
  pixels: Uint8Array;
  /** Up to sixteen colors, three bytes each. */
  palette: Uint8Array;
}
export interface Art { front: Picture; back: Picture }
export interface Game {
  id: string;
  species: Species[];
  art: Map<string, Art>;
  /** Set when nobody has checked the reader against a real copy of this game. */
  untried?: boolean;
}

/** Reads numbers from the file, and refuses to look outside it. */
export class Reader {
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
  u32(at: number): number {
    return this.u16(at) + this.u16(at + 2) * 0x10000;
  }
}

export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Names are written in capitals in most of these games. */
export const titleCase = (name: string) => name.trim().toLowerCase().replace(/(^|[ .-])\p{L}/gu, (s) => s.toUpperCase());

/** Whether something that was read could be a name. */
export const isName = (name: string) => /[\p{L}\d]/u.test(name) && name.length <= 20;

const COMPRESSED = 'A picture isn’t packed the way it should be.';

/** Unpacks the compression built into the Game Boy Advance and DS: runs of plain bytes and copies of earlier ones. */
export function unpack(bytes: Uint8Array, at: number, limit: number): Uint8Array {
  const rom = new Reader(bytes);
  const kind = rom.u8(at);
  if (kind !== 0x10 && kind !== 0x11) throw new RomError(COMPRESSED);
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
      let length = (rom.u8(from) >> 4) + (kind === 0x10 ? 3 : 1);
      // The DS adds two longer forms, which spend more bytes on the length.
      if (kind === 0x11 && length === 1) {
        length = (((rom.u8(from) & 15) << 4) | (rom.u8(from + 1) >> 4)) + 0x11;
        from += 1;
      } else if (kind === 0x11 && length === 2) {
        length = (((rom.u8(from) & 15) << 12) | (rom.u8(from + 1) << 4) | (rom.u8(from + 2) >> 4)) + 0x111;
        from += 2;
      }
      const back = (((rom.u8(from) & 15) << 8) | rom.u8(from + 1)) + 1;
      from += 2;
      if (back > to) throw new RomError('A picture refers to data before its start.');
      for (; length > 0 && to < out.length; length--, to++) out[to] = out[to - back];
    }
  }
  return out;
}

/** Colors with five bits each for red, green and blue. */
export function readColors(rom: Reader, at: number, count: number): Uint8Array {
  const out = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const c = rom.u16(at + i * 2);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round((((c >> (5 * k)) & 31) * 255) / 31);
  }
  return out;
}

/** Four bits to a pixel, in tiles of eight by eight. Draws some of them into a rectangle of the picture. */
export function drawTiles(packed: Uint8Array, firstTile: number, pixels: Uint8Array, size: number, left: number, top: number, width: number, height: number) {
  for (let i = 0; i < width * height; i++) {
    const tile = Math.floor(i / 64);
    const x = left + (tile % (width / 8)) * 8 + (i % 8);
    const y = top + Math.floor(tile / (width / 8)) * 8 + (Math.floor(i / 8) % 8);
    pixels[y * size + x] = (packed[firstTile * 32 + (i >> 1)] >> (i % 2 ? 4 : 0)) & 15;
  }
}

/**
 * Game Boy pictures have four colors and no see-through one. This clears the background,
 * which is whatever part of the lightest color touches the edge, and keeps the rest as a fifth color.
 * Creatures seen from behind are cut off at the bottom, so nothing gets in from there.
 */
export function cutOut(size: number, pixels: Uint8Array, colors: Uint8Array, behind = false): Picture {
  let floor = size - 1;
  if (behind) while (floor > 0 && !pixels.subarray(floor * size, (floor + 1) * size).some((c) => c)) floor--;
  const outside = new Uint8Array(pixels.length);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    const i = y * size + x;
    if (x < 0 || y < 0 || x >= size || y > floor || outside[i] || pixels[i]) return;
    outside[i] = 1;
    queue.push(i);
  };
  for (let k = 0; k < size; k++) {
    visit(k, 0);
    if (!behind) visit(k, floor);
    visit(0, k);
    visit(size - 1, k);
  }
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const x = i % size;
    const y = Math.floor(i / size);
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  const palette = new Uint8Array(15);
  palette.set(colors.subarray(0, 12));
  palette.set(colors.subarray(0, 3), 12);
  return { size, palette, pixels: pixels.map((c, i) => c || (outside[i] || i >= (floor + 1) * size ? 0 : 4)) };
}

/** Matchups since the second generation, up to the fifth. Anything left out is neutral. */
const MODERN: Record<Type, { strong: Type[]; weak: Type[]; none?: Type[] }> = {
  normal: { strong: [], weak: ['rock', 'steel'], none: ['ghost'] },
  fire: { strong: ['grass', 'ice', 'bug', 'steel'], weak: ['fire', 'water', 'rock', 'dragon'] },
  water: { strong: ['fire', 'ground', 'rock'], weak: ['water', 'grass', 'dragon'] },
  electric: { strong: ['water', 'flying'], weak: ['electric', 'grass', 'dragon'], none: ['ground'] },
  grass: { strong: ['water', 'ground', 'rock'], weak: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'] },
  ice: { strong: ['grass', 'ground', 'flying', 'dragon'], weak: ['fire', 'water', 'ice', 'steel'] },
  fighting: { strong: ['normal', 'ice', 'rock', 'dark', 'steel'], weak: ['poison', 'flying', 'psychic', 'bug'], none: ['ghost'] },
  poison: { strong: ['grass'], weak: ['poison', 'ground', 'rock', 'ghost'], none: ['steel'] },
  ground: { strong: ['fire', 'electric', 'poison', 'rock', 'steel'], weak: ['grass', 'bug'], none: ['flying'] },
  flying: { strong: ['grass', 'fighting', 'bug'], weak: ['electric', 'rock', 'steel'] },
  psychic: { strong: ['fighting', 'poison'], weak: ['psychic', 'steel'], none: ['dark'] },
  bug: { strong: ['grass', 'psychic', 'dark'], weak: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel'] },
  rock: { strong: ['fire', 'ice', 'flying', 'bug'], weak: ['fighting', 'ground', 'steel'] },
  ghost: { strong: ['psychic', 'ghost'], weak: ['dark', 'steel'], none: ['normal'] },
  dragon: { strong: ['dragon'], weak: ['steel'] },
  dark: { strong: ['psychic', 'ghost'], weak: ['fighting', 'dark', 'steel'] },
  steel: { strong: ['ice', 'rock'], weak: ['fire', 'water', 'electric', 'steel'] },
};
export const modernChart = (attacker: Type, defender: Type) => {
  const { strong, weak, none } = MODERN[attacker];
  return strong.includes(defender) ? 2 : weak.includes(defender) ? 0.5 : none?.includes(defender) ? 0 : 1;
};
export const takenBy = (types: readonly Type[], chart: (attacker: Type, defender: Type) => number): Species['takes'] =>
  Object.fromEntries(TYPES.map((t) => [t, types.reduce((total, own) => total * chart(t, own), 1)]));

/** A move as the games describe it. Effects use the third generation's numbers, which later games extend. */
export interface RawMove {
  name: string;
  effect: number;
  power: number;
  type: Type | undefined;
  /** Out of 100. Zero, or anything over 100, never misses. */
  accuracy: number;
  pp: number;
  /** Chance of the side effect, out of 100. */
  chance: number;
  priority: number;
  /** Since the fourth generation, each move says which stats it uses. Before that, its type decides. */
  special?: boolean;
}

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

const LAST_KNOWN_EFFECT = 213;

/** Turns one of a game's moves into one of ours, or nothing if this engine can't play it fairly. */
export function convertMove(raw: RawMove): Move | undefined {
  const { name, effect, power, type, pp, chance, priority, special } = raw;
  const accuracy = raw.accuracy === 0 ? 100 : Math.min(100, raw.accuracy);
  if (!isName(name) || pp === 0) return undefined;

  if (power > 1) {
    const move: Move = { name, pp, type, power, accuracy };
    if (special !== undefined) move.special = special;
    if (priority > 0) move.priority = Math.min(priority, 5);
    const status = ({ 2: 'poison', 4: 'burn', 6: 'numb', 77: 'poison', 125: 'burn', 152: 'numb', 200: 'burn', 202: 'poison', 209: 'poison' } as const)[effect];
    if (status) return { ...move, inflicts: { status, chance: chance || 10 } };
    if (effect === 3) return { ...move, drain: 0.5 };
    if (effect === 48) return { ...move, recoil: 0.25 };
    if (effect === 198) return { ...move, recoil: 1 / 3 };
    // Later games add effects past the ones listed here. Their strongest moves come with a catch, so those are left out.
    return PLAIN.has(effect) || (effect > LAST_KNOWN_EFFECT && power <= 120) ? move : undefined;
  }
  if (power === 1) return undefined;
  const status = ({ 1: 'sleep', 33: 'poison', 66: 'poison', 67: 'numb', 167: 'burn' } as const)[effect];
  if (status) return { name, pp, inflicts: { status, chance: accuracy } };
  if ([32, 132, 133, 134, 157, 214].includes(effect)) return { name, pp, heal: 0.5 };
  const boost = BOOSTS[effect];
  return boost && { name, pp, boost: { stat: boost[0], by: boost[1], target: boost[2] } };
}

/** Picks up to three attacks of different types and the most useful other move. */
export function chooseMoves(known: readonly Move[], types: readonly Type[], base: Species['base']): Move[] {
  const best = Math.max(base.atk, base.spc);
  const worth = (m: Move) =>
    m.power! * ((m.accuracy ?? 100) / 100) * (m.type && types.includes(m.type) ? 1.5 : 1) * ((isSpecial(m) ? base.spc : base.atk) / best) * (m.recoil ? 0.8 : 1);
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

/** What a reader finds for one creature. */
export interface Found {
  id: string;
  name: string;
  types: readonly (Type | undefined)[];
  base: Species['base'];
  moves: Iterable<number>;
  art: Art;
}

/** Puts a creature together, or throws if the parts don't make sense. */
export function build(found: Found, moves: ReadonlyMap<number, Move>, chart?: (attacker: Type, defender: Type) => number): Species {
  const { id, name, base } = found;
  const [first, second] = found.types;
  if (!isName(name) || !first || !second || Object.values(base).includes(0)) throw new RomError('A creature is missing something.');
  const types: Species['types'] = first === second ? [first] : [first, second];
  const known = [...new Set(found.moves)].flatMap((move) => moves.get(move) ?? []);
  const species: Species = { id, name, topping: '', types, base, moves: chooseMoves(known, types, base) };
  return chart ? { ...species, takes: takenBy(types, chart) } : species;
}

/** Runs a reader for each creature in turn. One that is damaged is skipped, so that it doesn't spoil the rest. */
export async function collect(id: string, numbers: readonly number[], read: (n: number) => Promise<{ species: Species; art: Art }> | { species: Species; art: Art }): Promise<Game> {
  const species: Species[] = [];
  const art: Game['art'] = new Map();
  for (const n of numbers) {
    try {
      const found = await read(n);
      species.push(found.species);
      art.set(found.species.id, found.art);
    } catch (error) {
      if (!(error instanceof RomError)) throw error;
    }
  }
  if (species.length < 12) throw new RomError('That looks like the right game, but its creatures can’t be read. The file may be damaged or heavily modified.');
  return { id, species, art };
}
