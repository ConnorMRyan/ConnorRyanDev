// The fifth generation: Black, White, Black 2 and White 2, US versions, for the Nintendo DS.
import type { Move, Type } from '../engine.ts';
import { build, collect, convertMove, drawTiles, LEVEL, modernChart, range, readColors, Reader, RomError, titleCase, unpack, type Game, type Picture } from './common.ts';
import { DsFiles } from './ds.ts';

const SPECIES = 649;
const MOVES = 559;
const PICTURE_SIZE = 96;
const FILES_EACH = 20;

/** Which text files hold the creatures' names and the moves' names. */
const TEXT: Record<string, { names: number; moveNames: number }> = {
  black: { names: 70, moveNames: 203 }, white: { names: 70, moveNames: 203 },
  black2: { names: 90, moveNames: 403 }, white2: { names: 90, moveNames: 403 },
};

const TYPE_IDS: readonly Type[] = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel',
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark',
];

/** Each line of text is scrambled with its own key, which turns by three bits at every letter. */
export function readLines(file: Reader): string[] {
  const start = file.u32(12);
  return range(0, file.u16(2) - 1).map((i) => {
    const at = start + file.u32(start + 4 + i * 8);
    const length = Math.min(file.u16(start + 8 + i * 8), 64);
    let key = (0x7c89 + i * 0x2983) & 0xffff;
    let line = '';
    for (let n = 0; n < length; n++) {
      const c = file.u16(at + n * 2) ^ key;
      if (c === 0xffff) break;
      line += c === 0x246d ? '♂' : c === 0x246e ? '♀' : String.fromCharCode(c);
      key = ((key << 3) | (key >> 13)) & 0xffff;
    }
    return titleCase(line);
  });
}

/** The still picture is cut into four blocks: one large, two beside and below it, and one in the corner. */
const BLOCKS = [[0, 0, 64, 64], [64, 0, 32, 64], [0, 64, 64, 32], [64, 64, 32, 32]];
const PICTURE_BYTES = (PICTURE_SIZE * PICTURE_SIZE) / 2;

function picture(file: Reader, palette: Uint8Array): Picture {
  const packed = unpack(file.bytes, 0, 0x30 + PICTURE_BYTES);
  if (packed.length < 0x30 + PICTURE_BYTES) throw new RomError('A picture is too small.');
  const pixels = new Uint8Array(PICTURE_SIZE * PICTURE_SIZE);
  let tile = 0;
  for (const [left, top, width, height] of BLOCKS) {
    drawTiles(packed.subarray(0x30), tile, pixels, PICTURE_SIZE, left, top, width, height);
    tile += (width * height) / 64;
  }
  return { size: PICTURE_SIZE, pixels, palette };
}

export async function readGen5(file: Blob, id: string): Promise<Game> {
  const files = await DsFiles.open(file);
  const [stats, moveRows, learnsets, pictures, text] = await Promise.all(
    ['a/0/1/6', 'a/0/2/1', 'a/0/1/8', 'a/0/0/4', 'a/0/0/2'].map((path) => files.archive(path)),
  );
  const names = readLines(await text.get(TEXT[id].names));
  const moveNames = readLines(await text.get(TEXT[id].moveNames));
  if (names.length <= SPECIES || moveNames.length <= MOVES) throw new RomError('That looks like the right game, but its names aren’t where they should be. It may be another region’s version, or a modified copy.');

  const moves = new Map<number, Move>();
  await Promise.all(range(1, MOVES).map(async (i) => {
    const row = await moveRows.get(i);
    const move = convertMove({
      name: moveNames[i], type: TYPE_IDS[row.u8(0)], special: row.u8(2) === 2, power: row.u8(3), accuracy: row.u8(4), pp: row.u8(5),
      priority: (row.u8(6) << 24) >> 24, chance: row.u8(10), effect: row.u16(16),
    });
    if (move) moves.set(i, move);
  }));

  return collect(id, range(1, SPECIES), async (n) => {
    const first = n * FILES_EACH;
    const [row, list, front, back, colors] = await Promise.all([stats.get(n), learnsets.get(n), pictures.get(first), pictures.get(first + 9), pictures.get(first + 18)]);
    const [hp, atk, def, spd, spc, res, one, two] = range(0, 7).map((k) => row.u8(k));
    const palette = readColors(colors, 0x28, 16);
    const art = { front: picture(front, palette), back: picture(back, palette) };
    const known: number[] = [];
    for (let at = 0; list.u16(at) !== 0xffff; at += 4) if (list.u16(at + 2) <= LEVEL) known.push(list.u16(at));
    return { art, species: build({ id: `${id}-${n}`, name: names[n], types: [TYPE_IDS[one], TYPE_IDS[two]], base: { hp, atk, def, spc, res, spd }, moves: known, art }, moves, modernChart) };
  });
}
