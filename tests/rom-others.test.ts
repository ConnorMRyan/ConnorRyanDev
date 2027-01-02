import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMonster, effectiveness, isSpecial, rollDamage, type Move } from '../src/nigirimon/engine.ts';
import { cutOut, Reader, RomError, unpack, type Picture } from '../src/nigirimon/rom/common.ts';
import { unpackPicture } from '../src/nigirimon/rom/gen1.ts';
import { unpackGen2 } from '../src/nigirimon/rom/gen2.ts';
import { readGame } from '../src/nigirimon/rom/index.ts';
import { FILLED, madeUpBlack, madeUpCrystal, madeUpDs4, madeUpRed, packGen1, packGen2, testPixels, type Mode } from './made-up-others.ts';

const read = (bytes: Uint8Array) => readGame(new Blob([bytes as Uint8Array<ArrayBuffer>]));
const named = (moves: readonly Move[], name: string) => moves.find((m) => m.name === name);
const color = (p: Picture, c: number) => [...p.palette.slice(c * 3, c * 3 + 3)];

/** Game Boy pictures gain a fifth color for light areas inside the outline. */
function checkCutOut(p: Picture, size: number) {
  const wanted = testPixels(size, 4);
  assert.equal(p.size, size);
  p.pixels.forEach((c, i) => assert.equal(c === 4 ? 0 : c, wanted[i], `pixel ${i}`));
  assert.equal(p.pixels[3 * size + 3], 0, 'outside is see-through');
  assert.equal(p.pixels[20 * size + 20], 4, 'inside is not');
}

test('first generation: all three ways of packing a picture unpack', () => {
  for (const size of [40, 56]) {
    for (const mode of [0, 1, 2] as Mode[]) {
      for (const first of [0, 1] as const) {
        const { pixels, tiles } = unpackPicture(new Reader(Uint8Array.from(packGen1(testPixels(size, 4), size, mode, first))), 0);
        assert.equal(tiles * 8, size);
        assert.deepEqual(pixels, testPixels(size, 4), `mode ${mode}, layer ${first} first`);
      }
    }
  }
});

test('a light body that runs off the bottom is kept when seen from behind', () => {
  // An arch: dark sides and top around a light middle, open below, with an empty last row.
  const pixels = Uint8Array.from([
    0, 0, 0, 0, 0, 0,
    0, 3, 3, 3, 3, 0,
    0, 3, 0, 0, 3, 0,
    0, 3, 0, 0, 3, 0,
    0, 3, 0, 0, 3, 0,
    0, 0, 0, 0, 0, 0,
  ]);
  const middle = (behind: boolean) => cutOut(6, pixels, new Uint8Array(12), behind).pixels;
  assert.equal(middle(true)[4 * 6 + 2], 4);
  assert.equal(middle(true)[4 * 6], 0, 'beside it is still see-through');
  assert.equal(middle(true)[5 * 6 + 2], 0, 'so is the empty row');
  assert.equal(middle(false)[4 * 6 + 2], 0, 'from the front it is background');
});

test('first generation: a whole game', async () => {
  const game = await read(madeUpRed());
  assert.equal(game.id, 'red');
  assert.equal(game.untried, false);
  assert.equal(game.species.length, 151);
  const [one, two] = game.species;
  assert.equal(one.name, 'Bun Ab', 'names follow the game’s own order');
  assert.deepEqual(one.types, ['fire']);
  assert.deepEqual(two.types, ['fire', 'poison']);
  assert.deepEqual(one.base, { hp: 50, atk: 60, def: 70, spd: 80, spc: 90 });
  assert.equal(one.takes, undefined, 'keeps to the first-generation matchups');
  assert.deepEqual(named(one.moves, 'Snack Ac')?.inflicts, { status: 'burn', chance: 30 }, 'taught by a machine');
  assert.equal(named(one.moves, 'Snack Af')?.heal, 0.5);
  assert.equal(named(one.moves, 'Snack Ae'), undefined, 'fainting moves are left out');
  assert.ok(game.species.every((s) => !named(s.moves, 'Snack Bo')), 'learned too late');
  for (const s of game.species) checkCutOut(game.art.get(s.id)!.front, 40);
  assert.deepEqual(color(game.art.get(one.id)!.front, 1), [255, 0, 0]);
  assert.deepEqual(color(game.art.get(one.id)!.front, 2), [0, 0, 255]);
});

test('second generation: every kind of copy unpacks', () => {
  const unpacked = (...bytes: number[]) => [...unpackGen2(new Reader(Uint8Array.from([...bytes, 0xff])), 0, 64)];
  const start = [0x02, 1, 2, 3];
  assert.deepEqual(unpacked(...start, 0x22, 9), [1, 2, 3, 9, 9, 9]);
  assert.deepEqual(unpacked(0x44, 7, 8), [7, 8, 7, 8, 7]);
  assert.deepEqual(unpacked(0x61, 0x00, 5), [0, 0, 5]);
  assert.deepEqual(unpacked(...start, 0x83, 0x82), [1, 2, 3, 1, 2, 3, 1], 'from three back, and into itself');
  assert.deepEqual(unpacked(...start, 0x81, 0x00, 0x01), [1, 2, 3, 2, 3], 'from the start');
  assert.deepEqual(unpacked(...start, 0xa1, 0x82), [1, 2, 3, 0x80, 0x40], 'flipped');
  assert.deepEqual(unpacked(...start, 0xc2, 0x80), [1, 2, 3, 3, 2, 1], 'backwards');
  const data = Uint8Array.from({ length: 900 }, (_, i) => (i < 700 ? 4 : i & 3));
  assert.deepEqual(unpackGen2(new Reader(Uint8Array.from(packGen2(data))), 0, 900), data, 'long runs');
  assert.throws(() => unpacked(0x80, 0x85), /before its start/);
});

test('second generation: a whole game', async () => {
  const game = await read(madeUpCrystal());
  assert.equal(game.id, 'crystal');
  assert.equal(game.species.length, 251);
  const [one, two] = game.species;
  assert.equal(one.name, 'Bun Ab');
  assert.deepEqual(two.types, ['fire', 'steel']);
  assert.deepEqual(one.base, { hp: 50, atk: 60, def: 70, spd: 80, spc: 90, res: 100 });
  assert.equal(effectiveness('ground', two), 4);
  assert.equal(effectiveness('poison', two), 0);
  assert.deepEqual(named(one.moves, 'Snack Ac')?.inflicts, { status: 'numb', chance: 30 });
  assert.equal(named(one.moves, 'Snack Ad')?.priority, 1);
  const { front, back } = game.art.get(one.id)!;
  checkCutOut(front, 40);
  checkCutOut(back, 48);
  assert.deepEqual([0, 1, 2, 3].map((c) => color(front, c)), [[255, 255, 255], [255, 0, 0], [0, 0, 255], [0, 0, 0]]);
  assert.ok(game.art.has('crystal201'), 'the one with a picture for each letter');
});

for (const kind of ['platinum', 'diamond'] as const) {
  test(`fourth generation: a whole game, laid out like ${kind}`, async () => {
    const game = await read(madeUpDs4(kind));
    assert.equal(game.untried, kind === 'diamond', 'only checked with a real Platinum');
    assert.equal(game.species.length, FILLED, 'empty creatures are skipped');
    const [one, two] = game.species;
    assert.equal(one.name, 'Bun Ab');
    assert.deepEqual(two.types, ['fire', 'dark']);
    assert.deepEqual(one.base, { hp: 50, atk: 60, def: 70, spd: 80, spc: 90, res: 100 });
    const special = named(one.moves, 'Snack Ab')!;
    assert.ok(isSpecial(special), 'a normal move that uses special');
    assert.equal(special.priority, 1);
    assert.ok(!isSpecial(named(one.moves, 'Snack Ac')!), 'a fire move that uses attack');
    for (const s of game.species) {
      const { front, back } = game.art.get(s.id)!;
      const wanted = testPixels(80, 16);
      // The corner that seeds the scrambling is blank in the made-up file.
      if (kind === 'platinum') wanted[0] = 0;
      assert.deepEqual(front.pixels, wanted);
      assert.deepEqual(back.pixels, wanted);
    }
    assert.deepEqual(color(game.art.get(one.id)!.front, 1), [255, 0, 0]);
  });
}

test('fifth generation: a whole game', async () => {
  const game = await read(madeUpBlack());
  assert.equal(game.id, 'black');
  assert.equal(game.species.length, FILLED);
  const [one, two] = game.species;
  assert.equal(one.name, 'Bun Ab');
  assert.deepEqual(two.types, ['fire', 'dark']);
  assert.deepEqual(one.base, { hp: 50, atk: 60, def: 70, spd: 80, spc: 90, res: 100 });
  assert.ok(isSpecial(named(one.moves, 'Snack Ab')!));
  assert.equal(named(one.moves, 'Snack Ab')!.accuracy, 100);
  assert.deepEqual(named(one.moves, 'Snack Ac')!.inflicts, { status: 'burn', chance: 10 });
  const { front, back } = game.art.get(one.id)!;
  assert.deepEqual(front.pixels, testPixels(96, 16));
  assert.deepEqual(back.pixels, front.pixels);
});

test('the DS’s longer copies unpack', () => {
  const run = (...bytes: number[]) => unpack(Uint8Array.from([0x11, 0, 4, 0, 0x40, 7, ...bytes]), 0, 1024);
  // A copy of 1,023 more sevens, in the longest form.
  assert.ok(run(0x10, 0x2e, 0xe0, 0x00).every((b) => b === 7));
});

test('a move’s own category beats its type', () => {
  const s = { id: '', name: '', topping: '', types: ['normal'] as const, moves: [], base: { hp: 80, atk: 150, def: 80, spc: 30, res: 80, spd: 50 } };
  const roll = { int: (n: number) => (n === 38 ? 37 : n === 256 ? 100 : 0) };
  const hit = (special: boolean) => rollDamage({ name: '', pp: 1, type: 'water', power: 80, special }, createMonster(s), createMonster(s), roll)!.damage;
  assert.ok(hit(false) > hit(true) * 2);
});

test('damaged games fail safely', async () => {
  for (const [make, ranges] of [
    [madeUpRed, [[0x38000, 0x39800], [0x3b05c, 0x3c000], [0x25000, 0x26800], [0x725c8, 0x72700]]],
    [madeUpCrystal, [[0x425b1, 0x42800], [0x120000, 0x120600], [0x120000, 0x121800]]],
    [() => madeUpDs4('platinum'), [[0x4000, 0x4200], [0x8000, 0x8028], [0x10000, 0x80000]]],
    [madeUpBlack, [[0x4000, 0x4100], [0x8000, 0x8028], [0x10000, 0x80000]]],
  ] as [() => Uint8Array, number[][]][]) {
    const whole = make();
    for (let seed = 1; seed <= ranges.length * 2; seed++) {
      const broken = whole.slice();
      let n = seed * 7919;
      const next = () => (n = (n * 1103515245 + 12345) % 2147483648);
      const [from, to] = ranges[seed % ranges.length];
      for (let i = from + (next() % 40); i < to; i += 1 + (next() % 60)) broken[i] = next() >> 16;
      try {
        for (const s of (await read(broken)).species) assert.ok(s.moves.length >= 1 && s.moves.length <= 4);
      } catch (error) {
        assert.ok(error instanceof RomError, String((error as Error).stack));
      }
    }
  }
});
