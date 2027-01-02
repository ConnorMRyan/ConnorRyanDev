import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crc32 } from 'node:zlib';
import { CHARGER, KilnrunGame, moveIndex, recordedInput, type KilnrunInput } from '../src/live/kilnrunGame.ts';
import { compareWithBot, RunPlayer, timeLabel, type Recording, type Room, type Run } from '../src/live/kilnrunReplay.ts';

const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Recording;
/** 256 rooms with the scripted bot's and the random player's runs, exported by Kilnrun's scripts/export_demo.py. */
const official = load('./fixtures/kilnrun-runs.json');
const shown = load('../src/data/kilnrun-rooms.json');
const idle: KilnrunInput = { move: 0, shoot: 0 };
const RIGHT = 4;

const room = (enemies: Room['enemies'], blocks: Room['blocks'] = []) => ({ level: 0, blocks, enemies, runs: {} }) as unknown as Room;
const ticks = (game: KilnrunGame, count: number, input = idle) => { for (let i = 0; i < count; i++) game.advance(input); };

/** Replays a recorded run and hashes the state after every tick but the last, as the exporter does. */
function replay(level: Room, run: Run) {
  const game = new KilnrunGame(level);
  const hash = (crc: number) => crc32(new Uint8Array(game.snapshot().buffer), crc);
  let crc = hash(0);
  while (game.phase === 'playing') {
    game.advance(recordedInput(run.actions, game.tick));
    if (game.phase === 'playing') crc = hash(crc);
  }
  return { outcome: game.phase, ticks: game.tick, crc };
}

test('the browser rules match the Python game after every tick of 512 recorded runs', () => {
  let total = 0;
  for (const level of official.rooms) for (const [policy, run] of Object.entries(level.runs)) {
    const { outcome, ticks: length, crc } = run;
    assert.deepEqual(replay(level, run), { outcome, ticks: length, crc }, `${policy} in level ${level.level}`);
    total += length;
  }
  assert.equal(official.rooms.length, 256);
  assert.ok(total > 500_000);
});

test('the rooms on the page are the recorded ones, and the bot loses only the last', () => {
  for (const level of shown.rooms) assert.deepEqual(level, official.rooms.find((r) => r.level === level.level));
  assert.deepEqual(shown.rooms.map((r) => r.runs.bot.outcome), ['clear', 'clear', 'clear', 'death']);
  assert.equal(shown.rooms[0].runs.bot.ticks, 551);
});

test('seeking back and forth shows the same moment as playing straight through', () => {
  const level = shown.rooms[1];
  const straight = new RunPlayer(level, level.runs.bot), jumpy = new RunPlayer(level, level.runs.bot);
  for (const tick of [300, 20.5, 700, 699.25, 0, 5000]) {
    assert.deepEqual(jumpy.frame(tick), new RunPlayer(level, level.runs.bot).frame(tick));
  }
  assert.equal(straight.at(99999).phase, 'clear');
  assert.equal(straight.frame(0).tick, 0);
});

test('taking over keeps everything in flight and leaves the recording alone', () => {
  const level = shown.rooms[0], run = level.runs.bot;
  const player = new RunPlayer(level, run);
  let busy = 1;
  while (!player.at(busy).view().shots.length || busy < 200) busy++;
  const taken = player.at(busy).clone();
  assert.ok(taken.view().shots.length > 0);
  assert.deepEqual(taken.snapshot(), player.at(busy).snapshot());
  while (taken.phase === 'playing') taken.advance(recordedInput(run.actions, taken.tick));
  assert.equal(taken.tick, run.ticks);
  assert.equal(player.at(busy).tick, busy);
});

test('a charger waits until it lines up, then dashes until it hits something', () => {
  const game = new KilnrunGame(room([[2.5, 4.5, CHARGER, 1]]));
  ticks(game, 31);
  assert.deepEqual(game.view().enemies[0].dash, [1, 0]);
  while (game.view().enemies[0].dash[0]) ticks(game, 1);
  assert.ok(game.view(1).enemies[0].at[0] > 14, 'it runs past the player to the far wall');
  const { x, y } = { x: game.snapshot()[8], y: game.snapshot()[9] };
  ticks(game, 49);
  assert.deepEqual([game.snapshot()[8], game.snapshot()[9]], [x, y], 'then rests');
});

test('drawn enemies never twitch: outside a dash, each tick looks almost like the one before', () => {
  for (const level of official.rooms.slice(0, 40)) {
    const game = new KilnrunGame(level);
    const last = new Map<number, { at: [number, number]; v: [number, number]; calm: number }>();
    for (let t = 0; t < 900 && game.phase === 'playing'; t++) {
      game.advance({ move: [4, 8, 2, 7, 3, 5, 1, 6][Math.floor(t / 12) % 8], shoot: 0 });
      for (const e of game.view(1).enemies) {
        const old = last.get(e.id);
        const v: [number, number] = old ? [e.at[0] - old.at[0], e.at[1] - old.at[1]] : [0, 0];
        const calm = e.dash[0] || e.dash[1] ? 0 : (old?.calm ?? 0) + 1;
        if (old && calm > 25) {
          const jolt = Math.hypot(v[0] - old.v[0], v[1] - old.v[1]);
          assert.ok(jolt < .03, `level ${level.level}, enemy ${e.id} jolts by ${jolt.toFixed(3)} at tick ${t}`);
        }
        last.set(e.id, { at: e.at, v, calm });
      }
    }
  }
});

test('wall-clock steps are deterministic and a long pause is cut short', () => {
  const a = new KilnrunGame(shown.rooms[2]), b = new KilnrunGame(shown.rooms[2]);
  const input = { move: 7, shoot: 4 };
  for (let i = 0; i < 40; i++) {
    a.step(1000 / 60, input);
    b.step(1000 / 120, input);
    b.step(1000 / 120, input);
  }
  assert.deepEqual(a.snapshot(), b.snapshot());
  const { tick } = a;
  a.step(12000, idle);
  assert.equal(a.tick - tick, 6);
});

test('drawing between ticks moves things part of the way', () => {
  const game = new KilnrunGame(room([[12.5, 7.5, 1, 99]]));
  ticks(game, 1, { move: RIGHT, shoot: 0 });
  const from = game.view(1).player[0];
  game.step(1000 / 60 * 1.5, { move: RIGHT, shoot: 0 });
  const to = game.view(1).player[0];
  assert.ok(to > from);
  assert.ok(Math.abs(game.view().player[0] - (from + to) / 2) < 1e-6);
});

test('keys map to the game’s nine moves, and opposite keys cancel out', () => {
  assert.deepEqual([[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => moveIndex(x, y)), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});

test('results are compared with the bot fairly, including the room it loses', () => {
  const won = shown.rooms[0].runs.bot, lost = shown.rooms[3].runs.bot;
  assert.equal(compareWithBot(won, 'clear', 431), 'You took 7.2 seconds, 2.0 seconds faster than the bot.');
  assert.equal(compareWithBot(won, 'clear', 671), 'You took 11.2 seconds, 2.0 seconds slower than the bot.');
  assert.match(compareWithBot(won, 'death', 60), /^The bot cleared this room/);
  assert.match(compareWithBot(lost, 'clear', 900), /The bot never did/);
  assert.match(compareWithBot(lost, 'death', 900), /didn’t clear this room either/);
  assert.equal(timeLabel(551), '0:09');
});
