// The third generation: Pokémon Emerald, US version, for the Game Boy Advance.
import type { Type } from '../engine.ts';
import {
  build, collect, convertMove, drawTiles, LEVEL, range, readColors, Reader, RomError, titleCase, unpack,
  type Game, type Picture,
} from './common.ts';

/** Where the cartridge appears in the console's memory. Pointers in the file count from here. */
const BASE = 0x08000000;

/** The header holds pointers to these tables. */
const HEADER = { fronts: 0x128, backs: 0x12c, palettes: 0x130, names: 0x144, moveNames: 0x148, stats: 0x1bc, moves: 0x1cc };
/** These tables aren't in the header, so their addresses are fixed. */
const TABLES = { learnsets: 0x32937c, machineFlags: 0x31e898, machineMoves: 0x616040, chart: 0x31ace8, order: 0x31dc82 };

const SPECIES = 411;
const MOVES = 354;
const MACHINES = 58;
const PICTURE_SIZE = 64;
const PICTURE_BYTES = (PICTURE_SIZE * PICTURE_SIZE) / 2;

function pointer(rom: Reader, at: number): number {
  const target = rom.u32(at) - BASE;
  if (target < 0 || target >= rom.bytes.length) throw new RomError('The file points outside itself.');
  return target;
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
  return titleCase(out);
}

/** The type numbers the game uses. Number 9 is a placeholder with no matchups. */
export const TYPE_IDS: readonly (Type | undefined)[] = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', undefined,
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark',
];

function picture(rom: Reader, at: number, palette: Uint8Array): Picture {
  const packed = unpack(rom.bytes, at, PICTURE_BYTES);
  if (packed.length < PICTURE_BYTES) throw new RomError('A picture is too small.');
  const pixels = new Uint8Array(PICTURE_SIZE * PICTURE_SIZE);
  drawTiles(packed, 0, pixels, PICTURE_SIZE, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
  return { size: PICTURE_SIZE, pixels, palette };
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

/** Everything a creature could know at level 50, from leveling up and from teaching. */
function knownMoves(rom: Reader, index: number): Set<number> {
  const known = new Set<number>();
  const list = pointer(rom, TABLES.learnsets + index * 4);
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

export async function readEmerald(bytes: Uint8Array): Promise<Game> {
  const rom = new Reader(bytes);
  const at = Object.fromEntries(Object.entries(HEADER).map(([name, where]) => [name, pointer(rom, where)])) as Record<keyof typeof HEADER, number>;
  const chart = readChart(rom);

  const moves = new Map(range(1, MOVES).flatMap((i) => {
    const row = at.moves + i * 12;
    const [effect, power, type, accuracy, pp, chance] = range(0, 5).map((k) => rom.u8(row + k));
    const priority = (rom.u8(row + 7) << 24) >> 24;
    const move = convertMove({ name: text(rom, at.moveNames + i * 13, 13), effect, power, type: TYPE_IDS[type], accuracy, pp, chance, priority });
    return move ? [[i, move] as const] : [];
  }));

  // The file has its own order. This table gives each creature's place in the usual one.
  const place = (i: number) => rom.u16(TABLES.order + (i - 1) * 2);
  const order = range(1, SPECIES).sort((a, b) => place(a) - place(b));
  return collect('emerald', order, (i) => {
    const row = at.stats + i * 28;
    const [hp, atk, def, spd, spc, res, one, two] = range(0, 7).map((k) => rom.u8(row + k));
    const colors = unpack(bytes, pointer(rom, at.palettes + i * 8), 32);
    const palette = readColors(new Reader(colors), 0, 16);
    const art = {
      front: picture(rom, pointer(rom, at.fronts + i * 8), palette),
      back: picture(rom, pointer(rom, at.backs + i * 8), palette),
    };
    const species = build(
      { id: `e${i}`, name: text(rom, at.names + i * 11, 11), types: [TYPE_IDS[one], TYPE_IDS[two]], base: { hp, atk, def, spc, res, spd }, moves: knownMoves(rom, i), art },
      moves,
      (attacker, defender) => chart.get(`${attacker}>${defender}`) ?? 1,
    );
    return { species, art };
  });
}
