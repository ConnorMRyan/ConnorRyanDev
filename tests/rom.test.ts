import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { activeOf, createTeam, effectiveness, resolveTurn } from '../src/nigirimon/engine.ts';
import { RomError, unpack } from '../src/nigirimon/rom/common.ts';
import { readGame } from '../src/nigirimon/rom/index.ts';
import { MADE_UP_COUNT, madeUpGame, pack } from './made-up-game.ts';

const file = madeUpGame();
const read = (bytes: Uint8Array) => readGame(new Blob([bytes as Uint8Array<ArrayBuffer>]));
const game = await read(file);
const first = game.species.find((s) => s.id === 'e1')!;
const second = game.species.find((s) => s.id === 'e2')!;

test('creatures come out with their names, types, stats and order', () => {
  assert.equal(game.species.length, MADE_UP_COUNT);
  assert.equal(game.species.at(-1), first, 'sorted by the order table, which the file lists in reverse');
  assert.equal(first.name, 'Bun Ab');
  assert.deepEqual(first.types, ['fire']);
  assert.deepEqual(second.types, ['fire', 'steel']);
  assert.deepEqual(first.base, { hp: 61, atk: 80, def: 70, spd: 65, spc: 50, res: 55 });
});

test('moves keep the effects this engine can play, and drop the rest', () => {
  const names = (s: typeof first) => s.moves.map((m) => m.name);
  assert.deepEqual(names(second), ['Tin Tray', 'Oven Blast', 'Dough Slap', 'Long Nap']);
  assert.ok(names(first).includes('Soup Wave'), 'taught by a machine');
  assert.ok(!names(second).includes('Soup Wave'), 'learned too late');
  const find = (name: string) => second.moves.find((m) => m.name === name)!;
  assert.deepEqual(find('Oven Blast').inflicts, { status: 'burn', chance: 30 });
  assert.deepEqual(find('Long Nap').inflicts, { status: 'sleep', chance: 75 });
  assert.equal(find('Tin Tray').recoil, 0.25);
});

test('matchups come from the file, including the ones after the marker', () => {
  assert.equal(effectiveness('water', first), 2);
  assert.equal(effectiveness('dark', second), 0);
  assert.equal(effectiveness('grass', first), 1, 'not in the made-up chart, so neutral');
});

test('pictures are unpacked into the right places and colors', () => {
  const { front } = game.art.get('e1')!;
  assert.deepEqual([...front.pixels.slice(0, 3)], [1, 2, 0]);
  assert.equal(front.pixels[63 * 64 + 63], 3);
  assert.equal(front.pixels[55 * 64 + 63], 0);
  assert.deepEqual([...front.palette.slice(3, 9)], [255, 0, 0, 0, 0, 255]);
  const noise = Uint8Array.from({ length: 300 }, (_, i) => (i % 7 < 4 ? 9 : i & 255));
  assert.deepEqual(unpack(Uint8Array.from(pack(noise)), 0, 300), noise);
});

test('loaded creatures can battle', () => {
  const battle = { player: createTeam([first]), foe: createTeam([second]) };
  const steps = resolveTurn(battle, { player: { kind: 'move', index: 0 }, foe: { kind: 'move', index: 0 } }, { int: (n) => (n === 256 ? 100 : n - 1) });
  assert.ok(activeOf(steps.at(-1)!.battle.foe).hp < activeOf(battle.foe).hp);
});

test('other files get a clear message', async () => {
  await assert.rejects(read(new Uint8Array([0x50, 0x4b, 3, 4])), /zip/);
  await assert.rejects(read(new Uint8Array(1000)), /isn’t a file this page can read/);
  await assert.rejects(read(file.subarray(0, 5000)), /too small/);
  await assert.rejects(read(new Uint8Array()), RomError);
});

test('damaged files fail safely', async () => {
  // Scramble everything after the game code, with fixed seeds. Reading must finish, or refuse with our own error.
  for (let seed = 1; seed <= 12; seed++) {
    const broken = file.slice();
    let n = seed;
    const next = () => (n = (n * 1103515245 + 12345) % 2147483648);
    for (const [from, to, every] of [[0x128, 0x1d0, seed > 6 ? 30 : 1e9], [0x31a000, 0x32a000, 40], [0x800000, 0x80c000, 25], [0x900000, 0x900200, 20]]) {
      for (let i = from + (next() % every); i < to; i += 1 + (next() % every)) broken[i] = next() >> 16;
    }
    try {
      for (const s of (await read(broken)).species) assert.ok(s.moves.length >= 1 && s.moves.length <= 4);
    } catch (error) {
      assert.ok(error instanceof RomError, String(error));
    }
  }
  const copies = Uint8Array.from([0x10, 255, 0, 0, 0x80, 0x00, 0x05]);
  assert.throws(() => unpack(copies, 0, 2048), /before its start/);
});

test('the game has no way to send anything over the network', () => {
  const folder = new URL('../src/nigirimon/', import.meta.url);
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  assert.ok(files.includes('rom/emerald.ts'));
  for (const f of files) {
    const code = readFileSync(new URL(f, folder), 'utf8');
    assert.doesNotMatch(code, /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeer|new Image\b|<form|import\(/, f);
  }
});
