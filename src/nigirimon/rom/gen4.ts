// The fourth generation: Diamond, Pearl, Platinum, HeartGold and SoulSilver, US versions, for the Nintendo DS.
import type { Move } from '../engine.ts';
import { build, collect, convertMove, LEVEL, modernChart, range, readColors, Reader, RomError, titleCase, type Game, type Picture } from './common.ts';
import { DsFiles } from './ds.ts';
import { TYPE_IDS } from './emerald.ts';

const SPECIES = 493;
const MOVES = 467;
const PICTURE_SIZE = 80;

interface Layout {
  stats: string;
  moves: string;
  learnsets: string;
  pictures: string;
  text: string;
  /** Which text files hold the creatures' names and the moves' names. */
  names: number;
  moveNames: number;
  /** The first two games scramble pictures from the end, and the rest from the start. */
  fromEnd?: boolean;
}
const DIAMOND: Layout = {
  stats: 'poketool/personal/personal.narc', moves: 'poketool/waza/waza_tbl.narc', learnsets: 'poketool/personal/wotbl.narc',
  pictures: 'poketool/pokegra/pokegra.narc', text: 'msgdata/msg.narc', names: 362, moveNames: 588, fromEnd: true,
};
const PLATINUM: Layout = {
  stats: 'poketool/personal/pl_personal.narc', moves: 'poketool/waza/pl_waza_tbl.narc', learnsets: 'poketool/personal/wotbl.narc',
  pictures: 'poketool/pokegra/pl_pokegra.narc', text: 'msgdata/pl_msg.narc', names: 412, moveNames: 647,
};
const HEARTGOLD: Layout = { stats: 'a/0/0/2', moves: 'a/0/1/1', learnsets: 'a/0/3/3', pictures: 'a/0/0/4', text: 'a/0/2/7', names: 237, moveNames: 750 };
const LAYOUTS: Record<string, Layout> = { diamond: DIAMOND, pearl: DIAMOND, platinum: PLATINUM, heartgold: HEARTGOLD, soulsilver: HEARTGOLD };

const SYMBOLS: Record<number, string> = { 0x188: 'é', 0x1ab: '!', 0x1ac: '?', 0x1ae: '.', 0x1b3: '’', 0x1bb: '♂', 0x1bc: '♀', 0x1be: '-', 0x1de: ' ' };
function letter(c: number): string {
  if (c >= 0x121 && c <= 0x12a) return String(c - 0x121);
  if (c >= 0x12b && c <= 0x144) return String.fromCharCode(65 + c - 0x12b);
  if (c >= 0x145 && c <= 0x15e) return String.fromCharCode(97 + c - 0x145);
  return SYMBOLS[c] ?? '';
}

/** Text is scrambled with a key that depends on the file and on each line's number. */
export function readLines(file: Reader): string[] {
  const seed = file.u16(2);
  return range(0, file.u16(0) - 1).map((i) => {
    const key = (seed * 0x2fd * (i + 1)) & 0xffff;
    const at = (file.u16(4 + i * 8) ^ key) + (file.u16(6 + i * 8) ^ key) * 0x10000;
    const length = Math.min(file.u16(8 + i * 8) ^ key, 64);
    let k = (0x91bd3 * (i + 1)) & 0xffff;
    let line = '';
    for (let n = 0; n < length; n++) {
      const c = file.u16(at + n * 2) ^ k;
      if (c === 0xffff) break;
      line += letter(c);
      k = (k + 0x493d) & 0xffff;
    }
    return titleCase(line);
  });
}

/** Pictures are scrambled with a simple random number generator, seeded by one end of the data. */
function picture(file: Reader, palette: Uint8Array, fromEnd: boolean): Picture {
  const words = PICTURE_SIZE * 40;
  const order = range(0, words - 1);
  if (fromEnd) order.reverse();
  const data = new Uint16Array(words);
  let key = file.u16(0x30 + order[0] * 2);
  for (const i of order) {
    data[i] = file.u16(0x30 + i * 2) ^ (key & 0xffff);
    key = (Math.imul(key, 0x41c64e6d) + 0x6073) | 0;
  }
  // Two poses sit side by side. This takes the left one.
  const pixels = new Uint8Array(PICTURE_SIZE * PICTURE_SIZE);
  for (let i = 0; i < pixels.length; i++) {
    const x = i % PICTURE_SIZE;
    pixels[i] = (data[Math.floor(i / PICTURE_SIZE) * 40 + (x >> 2)] >> ((x & 3) * 4)) & 15;
  }
  return { size: PICTURE_SIZE, pixels, palette };
}

export async function readGen4(file: Blob, id: string): Promise<Game> {
  const layout = LAYOUTS[id];
  const files = await DsFiles.open(file);
  const [stats, moveRows, learnsets, pictures, text] = await Promise.all(
    [layout.stats, layout.moves, layout.learnsets, layout.pictures, layout.text].map((path) => files.archive(path)),
  );
  const names = readLines(await text.get(layout.names));
  const moveNames = readLines(await text.get(layout.moveNames));
  if (names.length <= SPECIES || moveNames.length <= MOVES) throw new RomError('That looks like the right game, but its names aren’t where they should be. It may be another region’s version, or a modified copy.');

  const moves = new Map<number, Move>();
  await Promise.all(range(1, MOVES).map(async (i) => {
    const row = await moveRows.get(i);
    const move = convertMove({
      name: moveNames[i], effect: row.u16(0), special: row.u8(2) === 1, power: row.u8(3), type: TYPE_IDS[row.u8(4)], accuracy: row.u8(5), pp: row.u8(6), chance: row.u8(7),
      priority: (row.u8(10) << 24) >> 24,
    });
    if (move) moves.set(i, move);
  }));

  return collect(id, range(1, SPECIES), async (n) => {
    // Male and female pictures are separate, and creatures that are only one of them leave the other empty.
    const either = async (first: number) => {
      const male = await pictures.get(n * 6 + first + 1);
      return male.bytes.length ? male : pictures.get(n * 6 + first);
    };
    const [row, list, back, front, colors] = await Promise.all([stats.get(n), learnsets.get(n), either(0), either(2), pictures.get(n * 6 + 4)]);
    const [hp, atk, def, spd, spc, res, one, two] = range(0, 7).map((k) => row.u8(k));
    const palette = readColors(colors, 0x28, 16);
    const art = { front: picture(front, palette, !!layout.fromEnd), back: picture(back, palette, !!layout.fromEnd) };
    const known: number[] = [];
    for (let at = 0; list.u16(at) !== 0xffff; at += 2) if (list.u16(at) >> 9 <= LEVEL) known.push(list.u16(at) & 0x1ff);
    return { art, species: build({ id: `${id}${n}`, name: names[n], types: [TYPE_IDS[one], TYPE_IDS[two]], base: { hp, atk, def, spc, res, spd }, moves: known, art }, moves, modernChart) };
  });
}
