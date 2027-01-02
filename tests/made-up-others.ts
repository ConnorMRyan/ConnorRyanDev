// Made-up files in the layouts of the other generations, filled with invented creatures. Nothing here comes from a real game.
import { pack } from './made-up-game.ts';

const KIB = 1024;
const BANK = 0x4000;
export type Mode = 0 | 1 | 2;

/** A lopsided test picture: an outline with a hollow middle, a dot in the first corner and a bar along one side. */
export function testPixels(size: number, colors: number): Uint8Array {
  const pixels = new Uint8Array(size * size);
  const set = (x: number, y: number, c: number) => (pixels[y * size + x] = c % colors || 1);
  for (let i = 8; i < size - 4; i++) {
    set(i, 8, 3);
    set(i, size - 5, 2);
    set(8, i, 3);
    set(size - 5, i, 1);
  }
  for (let y = 12; y < size - 12; y++) set(14, y, y);
  set(0, 0, 1);
  return pixels;
}

class Writer {
  readonly bytes: Uint8Array;
  constructor(size: number) {
    this.bytes = new Uint8Array(size);
  }
  put(at: number, data: ArrayLike<number>) {
    this.bytes.set(data, at);
  }
  u16(at: number, ...values: number[]) {
    values.forEach((n, i) => this.put(at + i * 2, [n & 255, (n >> 8) & 255]));
  }
  u32(at: number, n: number) {
    this.u16(at, n & 0xffff, n >>> 16);
  }
  ascii(at: number, text: string) {
    this.put(at, [...text].map((c) => c.charCodeAt(0)));
  }
}

const gbText = (name: string) => [...name].map((c) => (c === ' ' ? 0x7f : c.charCodeAt(0) - 65 + 0x80));
const letters = (i: number) => String.fromCharCode(65 + (Math.floor(i / 26) % 26), 65 + (i % 26));
export const bun = (i: number) => `BUN ${letters(i)}`;
const snack = (i: number) => `SNACK ${letters(i)}`;
const addressOf = (at: number) => BANK + (at % BANK);

/** Splits a picture into two layers of bits, going down one column of eight pixels after another. */
function layersOf(pixels: Uint8Array, size: number): [Uint8Array, Uint8Array] {
  const layers: [Uint8Array, Uint8Array] = [new Uint8Array((size * size) / 8), new Uint8Array((size * size) / 8)];
  pixels.forEach((c, i) => {
    const x = i % size;
    const at = (x >> 3) * size + Math.floor(i / size);
    for (const k of [0, 1]) if ((c >> k) & 1) layers[k][at] |= 0x80 >> (x & 7);
  });
  return layers;
}

/** First-generation packing. The three modes differ in how the second layer leans on the first. */
export function packGen1(pixels: Uint8Array, size: number, mode: Mode, first: 0 | 1): number[] {
  const bits: number[] = [];
  const number = (value: number, length: number) => {
    for (let b = length - 1; b >= 0; b--) bits.push((value >> b) & 1);
  };
  const differences = (plane: Uint8Array) => {
    const out = new Uint8Array(plane.length);
    for (let y = 0; y < size; y++) {
      let before = 0;
      for (let x = 0; x < size; x++) {
        const at = (x >> 3) * size + y;
        const bit = (plane[at] >> (7 - (x & 7))) & 1;
        if (bit !== before) out[at] |= 0x80 >> (x & 7);
        before = bit;
      }
    }
    return out;
  };
  const write = (plane: Uint8Array) => {
    const pairs = Array.from({ length: plane.length * 4 }, (_, i) => {
      const strip = Math.floor(i / size);
      return (plane[(strip >> 2) * size + (i % size)] >> (6 - 2 * (strip & 3))) & 3;
    });
    let i = 0;
    bits.push(pairs[0] ? 1 : 0);
    while (i < pairs.length) {
      if (pairs[i]) {
        while (i < pairs.length && pairs[i]) number(pairs[i++], 2);
        if (i < pairs.length) number(0, 2);
      } else {
        let run = 0;
        while (i < pairs.length && !pairs[i]) (run++, i++);
        const length = Math.floor(Math.log2(run + 1));
        for (let k = 1; k < length; k++) bits.push(1);
        bits.push(0);
        number(run + 1 - 2 ** length, length);
      }
    }
  };
  const layers = layersOf(pixels, size);
  const other = layers[1 - first];
  const mixed = mode === 0 ? other : other.map((byte, i) => byte ^ layers[first][i]);
  bits.push(first);
  write(differences(layers[first]));
  if (mode === 0) bits.push(0);
  else bits.push(1, mode - 1);
  write(mode === 1 ? mixed : differences(mixed));

  const out = [((size / 8) << 4) | (size / 8)];
  for (let i = 0; i < bits.length; i += 8) out.push(Array.from({ length: 8 }, (_, b) => bits[i + b] ?? 0).reduce((a, b) => a * 2 + b, 0));
  return out;
}

export function madeUpRed(): Uint8Array {
  const w = new Writer(1024 * KIB);
  w.ascii(0x134, 'POKEMON RED');
  const order = 0x41024;
  // Place 1 is empty, and creature n sits at place n + 1.
  for (let n = 1; n <= 151; n++) w.put(order + n, [n]);
  for (let p = 1; p <= 190; p++) w.put(0x1c21e + (p - 1) * 10, [...gbText(bun(p - 1)), 0x50, 0x50, 0x50, 0x50]);

  let at = 0xb0000;
  for (let i = 1; i <= 165; i++) {
    w.put(at, [...gbText(snack(i)), 0x50]);
    at += 9;
    // A plain fire attack, except for a few with effects: a burn, sleep, one that faints the user and healing.
    const [effect, power, type] = { 2: [0x22, 90, 21], 3: [0x20, 0, 0], 4: [0x07, 200, 0], 5: [0x38, 0, 0] }[i] ?? [0, 30, 20];
    w.put(0x38000 + (i - 1) * 6, [i, effect, power, type, i === 3 ? 127 : 255, 15]);
  }

  const size = 40;
  const pictures = ([[0, 0], [1, 1], [2, 0]] as const).map(([mode, first], i) => {
    const place = 0x1000 + i * 0x800;
    for (const bank of [1, 0x9, 0xa, 0xb, 0xc, 0xd]) w.put(bank * BANK + place, packGen1(testPixels(size, 4), size, mode, first));
    return BANK + place;
  });
  for (let n = 1; n <= 151; n++) {
    const row = n === 151 ? 0x425b : 0x383de + (n - 1) * 28;
    w.put(row, [n, 50, 60, 70, 80, 90, 20, n % 2 ? 20 : 3, 0, 0, 0x55]);
    w.u16(row + 11, pictures[n % 3], pictures[(n + 1) % 3]);
    w.put(row + 15, [1, 0, 0, 0]);
    // Every creature is taught by the first machine.
    w.put(row + 20, [1]);
  }
  for (let i = 0; i < 55; i++) w.put(0x13773 + i, [i + 2]);

  // One evolution, then move 3 at level 10, 5 at level 20 and 40 at level 127, which edited copies use for "never".
  w.put(0x3c000 - 0x100, [2, 5, 1, 9, 0, 10, 3, 20, 5, 127, 40, 0]);
  for (let p = 0; p < 190; p++) w.u16(0x3b05c + p * 2, addressOf(0x3c000 - 0x100));

  // Everyone uses palette 1: white, red, blue, black.
  w.put(0x725c8, new Array(152).fill(1));
  w.u16(0x72660 + 8, 0x7fff, 0x001f, 0x7c00, 0);
  return w.bytes;
}

/** Second-generation packing: plain bytes and long runs, which is enough to draw a picture. */
export function packGen2(data: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < data.length; ) {
    let run = 1;
    while (run < 1024 && data[i + run] === data[i]) run++;
    if (run > 32) out.push(0xe0 | (1 << 2) | ((run - 1) >> 8), (run - 1) & 255, data[i]);
    else if (run > 2) out.push((1 << 5) | (run - 1), data[i]);
    else out.push(run - 1, ...data.subarray(i, i + run));
    i += run;
  }
  return [...out, 0xff];
}
const interleave = ([low, high]: [Uint8Array, Uint8Array]) => Uint8Array.from({ length: low.length * 2 }, (_, i) => (i % 2 ? high : low)[i >> 1]);

export function madeUpCrystal(): Uint8Array {
  const w = new Writer(2048 * KIB);
  w.ascii(0x134, 'PM_CRYSTAL');
  w.ascii(0x13f, 'BYTE');
  let at = 0x1c9f29;
  for (let i = 1; i <= 251; i++) {
    w.put(0x53384 + (i - 1) * 10, [...gbText(bun(i)), 0x50, 0x50, 0x50, 0x50]);
    w.put(at, [...gbText(snack(i)), 0x50]);
    at += 9;
    const [effect, power, type, chance] = { 2: [6, 70, 23, 77], 3: [103, 50, 0, 0], 4: [33, 0, 3, 0] }[i] ?? [0, 30, 20, 0];
    w.put(0x41afb + (i - 1) * 7, [i, effect, power, type, 255, 10, chance]);
    const row = 0x51424 + (i - 1) * 32;
    w.put(row, [i, 50, 60, 70, 80, 90, 100, 20, i % 2 ? 20 : 9]);
    w.put(row + 17, [0x55]);
    w.u16(0x425b1 + (i - 1) * 2, addressOf(0x43f00));
    w.u16(0xa8ce + i * 8, 0x001f, 0x7c00);
    const pictures = i === 201 ? 0x124000 : 0x120000 + (i - 1) * 6;
    // The game adds 0x36 to these bank numbers as it reads them.
    w.put(pictures, [0x14, 0x00, 0x40, 0x14, 0x00, 0x50]);
  }
  w.put(0x43f00, [5, 20, 1, 9, 0, 1, 2, 10, 3, 20, 4, 51, 1, 0]);
  w.put(0x4a * BANK, packGen2(interleave(layersOf(testPixels(40, 4), 40))));
  w.put(0x4a * BANK + 0x1000, packGen2(interleave(layersOf(testPixels(48, 4), 48))));
  return w.bytes;
}

const u16s = (...values: number[]) => Uint8Array.from(values.flatMap((n) => [n & 255, (n >> 8) & 255]));

function archive(files: Uint8Array[]): Uint8Array {
  const total = files.reduce((n, f) => n + f.length, 0);
  const names = 28 + files.length * 8;
  const w = new Writer(names + 16 + 8 + total);
  w.ascii(0, 'NARC');
  w.u16(12, 16, 3);
  w.ascii(16, 'BTAF');
  w.u32(20, 12 + files.length * 8);
  w.u16(24, files.length);
  w.ascii(names, 'BTNF');
  w.u32(names + 4, 16);
  let at = 0;
  files.forEach((f, i) => {
    w.u32(28 + i * 8, at);
    w.u32(32 + i * 8, at + f.length);
    w.put(names + 24 + at, f);
    at += f.length;
  });
  return w.bytes;
}

/** A DS file with folders, as a list of paths and contents. */
function cartridge(code: string, contents: Record<string, Uint8Array>): Uint8Array {
  interface Folder { folders: Map<string, Folder>; files: string[] }
  const empty = (): Folder => ({ folders: new Map(), files: [] });
  const root = empty();
  for (const path of Object.keys(contents)) {
    const parts = path.split('/');
    let here = root;
    for (const part of parts.slice(0, -1)) {
      if (!here.folders.has(part)) here.folders.set(part, empty());
      here = here.folders.get(part)!;
    }
    here.files.push(path);
  }
  const all: Folder[] = [root];
  for (const f of all) all.push(...f.folders.values());

  const ordered: string[] = [];
  const lists = all.map((folder) => {
    const first = ordered.length;
    const entries: number[] = [];
    const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
    for (const path of folder.files) {
      const name = path.split('/').at(-1)!;
      entries.push(name.length, ...ascii(name));
      ordered.push(path);
    }
    for (const [name, sub] of folder.folders) {
      const id = 0xf000 + all.indexOf(sub);
      entries.push(0x80 | name.length, ...ascii(name), id & 255, id >> 8);
    }
    return { first, entries: [...entries, 0] };
  });

  const namesAt = 0x4000;
  const tableAt = 0x8000;
  let data = 0x10000;
  const w = new Writer(data + Object.values(contents).reduce((n, f) => n + f.length, 0) + 1024 * KIB);
  w.ascii(0x0c, code);
  let at = all.length * 8;
  lists.forEach(({ first, entries }, i) => {
    w.u32(namesAt + i * 8, at);
    w.u16(namesAt + i * 8 + 4, first);
    w.put(namesAt + at, entries);
    at += entries.length;
  });
  w.u32(0x40, namesAt);
  w.u32(0x44, at);
  w.u32(0x48, tableAt);
  w.u32(0x4c, ordered.length * 8);
  ordered.forEach((path, i) => {
    w.u32(tableAt + i * 8, data);
    w.put(data, contents[path]);
    data += contents[path].length;
    w.u32(tableAt + i * 8 + 4, data);
  });
  return w.bytes;
}

const list = (length: number, make: (i: number) => Uint8Array) => Array.from({ length }, (_, i) => make(i));
/** Pure red, then pure blue, after an unused first color. */
const dsPalette = () => {
  const w = new Writer(0x28 + 32);
  w.u16(0x28, 0, 0x001f, 0x7c00);
  return w.bytes;
};

function gen4Text(lines: string[]): Uint8Array {
  const seed = 0x1234;
  const w = new Writer(4 + lines.length * 8 + lines.reduce((n, l) => n + (l.length + 1) * 2, 0));
  w.u16(0, lines.length, seed);
  let at = 4 + lines.length * 8;
  lines.forEach((line, i) => {
    const key = (seed * 0x2fd * (i + 1)) & 0xffff;
    const codes = [...[...line].map((c) => (c === ' ' ? 0x1de : c.charCodeAt(0) - 65 + 0x12b)), 0xffff];
    w.u16(4 + i * 8, (at & 0xffff) ^ key, (at >>> 16) ^ key, codes.length ^ key, key);
    codes.forEach((c, n) => w.u16(at + n * 2, c ^ ((0x91bd3 * (i + 1) + 0x493d * n) & 0xffff)));
    at += codes.length * 2;
  });
  return w.bytes;
}

function gen4Picture(fromEnd: boolean): Uint8Array {
  const pixels = testPixels(80, 16);
  const words = new Uint16Array(3200);
  pixels.forEach((c, i) => (words[Math.floor(i / 80) * 40 + ((i % 80) >> 2)] |= c << ((i & 3) * 4)));
  // The second pose is solid, so that reading too far would show.
  for (let y = 0; y < 80; y++) words.fill(0xffff, y * 40 + 20, y * 40 + 40);
  const order = [...words.keys()];
  if (fromEnd) order.reverse();
  // The word that seeds the key has to be empty, and stores the seed itself.
  words[order[0]] = 0;
  const seed = 0x5678;
  let key = seed;
  const w = new Writer(0x30 + 6400);
  for (const i of order) {
    w.u16(0x30 + i * 2, words[i] ^ (key & 0xffff));
    key = (Math.imul(key, 0x41c64e6d) + 0x6073) | 0;
  }
  return w.bytes;
}

/** Creatures are only filled in up to this number, and the rest are left empty to show that they are skipped. */
export const FILLED = 20;

export function madeUpDs4(kind: 'platinum' | 'diamond'): Uint8Array {
  const art = gen4Picture(kind === 'diamond');
  const none = new Uint8Array();
  const blank = new Uint8Array(16);
  const moves = [
    // Effect, then whether it is physical (0), special (1) or neither (2), power, type, accuracy, uses and chance.
    Uint8Array.from([0, 0, 1, 80, 0, 100, 10, 0, 0, 0, 1, 0, 0, 0, 0, 0]),
    Uint8Array.from([4, 0, 0, 75, 10, 100, 10, 10, 0, 0, 0, 0, 0, 0, 0, 0]),
  ];
  const pl = kind === 'platinum' ? 'pl_' : '';
  const names = gen4Text(list(500, () => blank).map((_, i) => bun(i)));
  const moveNames = gen4Text(list(470, () => blank).map((_, i) => snack(i)));
  const [a, b] = kind === 'platinum' ? [412, 647] : [362, 588];
  return cartridge(kind === 'platinum' ? 'CPUE' : 'ADAE', {
    [`poketool/personal/${pl}personal.narc`]: archive(list(494, (i) => (i && i <= FILLED ? Uint8Array.from([50, 60, 70, 80, 90, 100, 10, i % 2 ? 10 : 17]) : new Uint8Array(8)))),
    'poketool/personal/wotbl.narc': archive(list(494, () => u16s((1 << 9) | 1, (30 << 9) | 2, (60 << 9) | 3, 0xffff))),
    [`poketool/waza/${pl}waza_tbl.narc`]: archive(list(468, (i) => moves[i - 1] ?? blank)),
    // Odd creatures only have male pictures, and even ones only female.
    [`poketool/pokegra/${pl}pokegra.narc`]: archive(list(494 * 6, (i) => {
      const n = Math.floor(i / 6);
      if (n === 0 || n > FILLED) return none;
      if (i % 6 > 3) return dsPalette();
      return i % 2 === n % 2 ? art : none;
    })),
    [`msgdata/${pl}msg.narc`]: archive(list(660, (i) => (i === a ? names : i === b ? moveNames : none))),
  });
}

function gen5Text(lines: string[]): Uint8Array {
  const start = 16;
  const w = new Writer(start + 4 + lines.length * 8 + lines.reduce((n, l) => n + (l.length + 1) * 2, 0));
  w.u16(0, 1, lines.length);
  w.u32(12, start);
  let at = 4 + lines.length * 8;
  lines.forEach((line, i) => {
    const codes = [...[...line].map((c) => c.charCodeAt(0)), 0xffff];
    w.u32(start + 4 + i * 8, at);
    w.u16(start + 8 + i * 8, codes.length, 0);
    let key = (0x7c89 + i * 0x2983) & 0xffff;
    codes.forEach((c, n) => {
      w.u16(start + at + n * 2, c ^ key);
      key = ((key << 3) | (key >> 13)) & 0xffff;
    });
    at += codes.length * 2;
  });
  return w.bytes;
}

/** Cuts a picture into the four blocks that these games store one after another. */
function gen5Picture(): Uint8Array {
  const size = 96;
  const pixels = testPixels(size, 16);
  const out = new Uint8Array(0x30 + (size * size) / 2);
  let at = 0x30;
  for (const [left, top, width, height] of [[0, 0, 64, 64], [64, 0, 32, 64], [0, 64, 64, 32], [64, 64, 32, 32]]) {
    for (let ty = top; ty < top + height; ty += 8) {
      for (let tx = left; tx < left + width; tx += 8) {
        for (let y = ty; y < ty + 8; y++) {
          for (let x = tx; x < tx + 8; x += 2) out[at++] = pixels[y * size + x] | (pixels[y * size + x + 1] << 4);
        }
      }
    }
  }
  return Uint8Array.from(pack(out));
}

export function madeUpBlack(): Uint8Array {
  const art = gen5Picture();
  const none = new Uint8Array();
  const blank = new Uint8Array(36);
  const move = (type: number, category: number, power: number, priority: number, chance: number, effect: number) => {
    const row = new Uint8Array(36);
    row.set([type, 0, category, power, 101, 10, priority, 0, 0, 0, chance]);
    row[16] = effect;
    return row;
  };
  const moves = [move(0, 2, 80, 1, 0, 0), move(9, 1, 75, 0, 10, 4)];
  return cartridge('IRBO', {
    'a/0/1/6': archive(list(650, (i) => (i && i <= FILLED ? Uint8Array.from([50, 60, 70, 80, 90, 100, 9, i % 2 ? 9 : 16]) : new Uint8Array(8)))),
    'a/0/1/8': archive(list(650, () => u16s(1, 1, 2, 30, 3, 60, 0xffff, 0xffff))),
    'a/0/2/1': archive(list(560, (i) => moves[i - 1] ?? blank)),
    'a/0/0/4': archive(list(650 * 20, (i) => {
      const n = Math.floor(i / 20);
      if (n === 0 || n > FILLED) return none;
      return i % 20 === 18 ? dsPalette() : i % 20 === 0 || i % 20 === 9 ? art : none;
    })),
    'a/0/0/2': archive(list(210, (i) => (i === 70 ? gen5Text(blankLines(650, bun)) : i === 203 ? gen5Text(blankLines(560, snack)) : none))),
  });
}
const blankLines = (length: number, make: (i: number) => string) => Array.from({ length }, (_, i) => make(i));
