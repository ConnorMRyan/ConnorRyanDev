// Builds a file with the same layout as the game the reader understands, filled with invented creatures.
// Nothing here comes from a real game.
const BASE = 0x08000000;
const MIB = 1024 * 1024;
const COUNT = 30;

const TYPE = { normal: 0, rock: 5, steel: 8, fire: 10, water: 11, grass: 12, dark: 17 };

/** Game text: capital letters start at 0xbb and 0xff ends a name. */
const encode = (name: string) => [...[...name].map((c) => (c === ' ' ? 0 : c.charCodeAt(0) - 65 + 0xbb)), 0xff];

/** Packs bytes the way the console expects, using copies wherever the last byte repeats. */
export function pack(data: Uint8Array): number[] {
  const out = [0x10, data.length & 255, (data.length >> 8) & 255, data.length >> 16];
  for (let i = 0; i < data.length; ) {
    const flagsAt = out.push(0) - 1;
    for (let bit = 7; bit >= 0 && i < data.length; bit--) {
      let run = 0;
      while (i > 0 && run < 18 && i + run < data.length && data[i + run] === data[i - 1]) run++;
      if (run >= 3) {
        out[flagsAt] |= 1 << bit;
        out.push((run - 3) << 4, 0);
        i += run;
      } else {
        out.push(data[i++]);
      }
    }
  }
  return out;
}

/** Effect, power, type, accuracy, uses, chance of a side effect. */
const MOVES: [string, number[], number?][] = [
  ['DOUGH SLAP', [0, 60, TYPE.normal, 100, 20, 0]],
  ['OVEN BLAST', [4, 80, TYPE.fire, 90, 15, 30]],
  ['SOUP WAVE', [0, 180, TYPE.water, 100, 10, 0]],
  ['CRUMB SHOT', [0, 40, TYPE.rock, 100, 20, 0], 1],
  ['LONG NAP', [1, 0, TYPE.normal, 75, 10, 0]],
  ['FLASH FREEZER', [38, 1, TYPE.water, 30, 5, 0]],
  ['BURNT CRUST', [7, 200, TYPE.normal, 100, 5, 0]],
  ['TIN TRAY', [48, 100, TYPE.steel, 100, 10, 0]],
];

export function madeUpGame(): Uint8Array {
  const bytes = new Uint8Array(16 * MIB);
  const put = (at: number, data: ArrayLike<number>) => bytes.set(data, at);
  const u16 = (at: number, n: number) => put(at, [n & 255, (n >> 8) & 255]);
  const pointer = (at: number, to: number) => {
    u16(at, to & 0xffff);
    u16(at + 2, (to + BASE) >>> 16);
  };
  put(0xac, [...'BPEE'].map((c) => c.charCodeAt(0)));

  const tables = { fronts: 0x800000, backs: 0x801000, palettes: 0x802000, names: 0x803000, moveNames: 0x805000, stats: 0x807000, moves: 0x80b000 };
  const header = { fronts: 0x128, backs: 0x12c, palettes: 0x130, names: 0x144, moveNames: 0x148, stats: 0x1bc, moves: 0x1cc };
  for (const key of Object.keys(tables) as (keyof typeof tables)[]) pointer(header[key], tables[key]);

  MOVES.forEach(([name, row, priority = 0], i) => {
    put(tables.moveNames + (i + 1) * 13, encode(name));
    put(tables.moves + (i + 1) * 12, [...row, 0, priority]);
  });

  // Fire beats grass, water beats fire, and dark can't touch steel. Then the marker, then one more row.
  put(0x31ace8, [TYPE.fire, TYPE.grass, 20, TYPE.water, TYPE.fire, 20, 0xfe, 0xfe, 0, TYPE.dark, TYPE.steel, 0, 0xff, 0xff, 0]);

  // One picture for everyone: the top left pixel is color 1, the one beside it color 2, and the last tile is all color 3.
  const pixels = new Uint8Array(2048);
  pixels[0] = 0x21;
  pixels.fill(0x33, 2048 - 32);
  put(0x900000, pack(pixels));
  // Color 1 is pure red and color 2 pure blue.
  put(0x910000, pack(Uint8Array.from({ length: 32 }, (_, i) => [0, 0, 0x1f, 0, 0, 0x7c][i] ?? 0)));
  // Knows moves 1 to 8 at level 1, except 3, which comes at level 51.
  MOVES.forEach((_, i) => u16(0x920000 + i * 2, ((i === 2 ? 51 : 1) << 9) | (i + 1)));
  u16(0x920000 + MOVES.length * 2, 0xffff);

  for (let i = 1; i <= COUNT; i++) {
    put(tables.names + i * 11, encode(`BUN ${String.fromCharCode(64 + Math.ceil(i / 26))}${String.fromCharCode(65 + (i % 26))}`));
    const second = i % 2 ? TYPE.fire : TYPE.steel;
    put(tables.stats + i * 28, [60 + i, 80, 70, 65, 50, 55, TYPE.fire, second]);
    pointer(tables.fronts + i * 8, 0x900000);
    pointer(tables.backs + i * 8, 0x900000);
    pointer(tables.palettes + i * 8, 0x910000);
    pointer(0x32937c + i * 4, 0x920000);
    // Listed in reverse, to show that the game's own order is used.
    u16(0x31dc82 + (i - 1) * 2, COUNT + 1 - i);
  }
  // A machine teaches move 3 to the first creature only.
  put(0x31e898 + 8, [1]);
  u16(0x616040, 3);
  return bytes;
}
export const MADE_UP_COUNT = COUNT;
