import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KilnrunGame, type KilnrunInput } from '../src/live/kilnrunGame.ts';
import type { Frame, Replay } from '../src/live/kilnrunReplay.ts';

const idle: KilnrunInput = {moveX:0, moveY:0, shootX:0, shootY:0};
function room(player: Frame['player'], enemies: Frame['enemies'], blocks: Replay['blocks'] = []): Replay {
  return {schema:1, levelSeed:0, resetSeed:0, randomSeed:0, sourceCommit:'test', width:15, height:9, ticksPerSecond:60, sampleEveryTicks:8, blocks, runs:[{
    policy:'bot', outcome:'clear', durationTicks:1, frames:[{tick:0, player, enemies, shots:[], bullets:[]}],
  }]};
}
function ticks(game: KilnrunGame, count: number, input = idle) {
  for (let i=0; i<count; i++) game.step(1000/60, input);
}

test('movement respects walls and solid tiles, and snapshots are independent', () => {
  const game = new KilnrunGame(room([2,4.5,6,6,0], [[12.5,7.5,1,99,.38]], [[3,4]]));
  ticks(game, 45, {...idle, moveX:1});
  assert.ok(game.frame.player[0] > 2);
  assert.ok(game.frame.player[0] <= 2.73);
  ticks(game, 120, {...idle, moveX:-1});
  assert.ok(game.frame.player[0] >= .27 && game.frame.player[0] < 1);
  const snapshot = game.frame;
  snapshot.player[0] = 100;
  snapshot.enemies[0][3] = 0;
  assert.ok(game.frame.player[0] < 1);
  assert.equal(game.frame.enemies[0][3], 99);
});

test('contact damage is gated by invulnerability and death freezes the game', () => {
  const game = new KilnrunGame(room([7.5,4.5,2,2,0], [[7.9,4.5,0,99,.33]]));
  ticks(game, 1);
  assert.equal(game.frame.player[2], 1);
  assert.ok(game.frame.player[4] > 0);
  ticks(game, 20);
  assert.equal(game.frame.player[2], 1);
  ticks(game, 60);
  assert.equal(game.phase, 'death');
  assert.equal(game.frame.player[2], 0);
  const end = game.frame;
  ticks(game, 60, {...idle, moveX:1, shootX:1});
  assert.deepEqual(game.frame, end);
});

test('cardinal shots hit and remove enemies, clearing the room', () => {
  const game = new KilnrunGame(room([3.5,4.5,6,6,0], [[6.5,4.5,1,2,.38]]));
  ticks(game, 90, {...idle, shootX:1, shootY:.5});
  assert.equal(game.phase, 'clear');
  assert.equal(game.frame.enemies.length, 0);
});

test('blocks intercept projectiles rather than allowing shots through', () => {
  const game = new KilnrunGame(room([3.5,4.5,6,6,0], [[7.5,4.5,1,10,.38]], [[5,4]]));
  ticks(game, 75, {...idle, shootX:1});
  assert.equal(game.frame.enemies[0][3], 10);
});

test('chaser navigates around a column of tiles', () => {
  const game = new KilnrunGame(room([9.5,4.5,6,6,0], [[2.5,4.5,0,99,.33]], [[5,2],[5,3],[5,4],[5,5],[5,6]]));
  ticks(game, 420);
  assert.ok(game.frame.enemies[0][0] > 5.6, 'enemy should have traversed the obstacle');
});

test('fixed steps are deterministic and clamp a long background interval', () => {
  const replay = room([7.5,4.5,6,6,0], [[11.5,6.5,2,6,.38]]);
  const a = new KilnrunGame(replay), b = new KilnrunGame(replay);
  const input = {moveX:-1, moveY:.5, shootX:1, shootY:0};
  for (let i=0; i<40; i++) {
    a.step(1000/60,input);
    b.step(1000/120,input);
    b.step(1000/120,input);
  }
  assert.deepEqual(a.frame,b.frame);
  const tick = a.frame.tick;
  a.step(12000,idle);
  assert.equal(a.frame.tick - tick, 6);
});

test('an unfinished room times out after one minute', () => {
  const game = new KilnrunGame(room([2.5,4.5,6,6,99999], [[12.5,4.5,1,99,.38]]));
  ticks(game, 3650);
  assert.equal(game.phase,'timeout');
  assert.equal(game.frame.tick,3600);
});

test('takeover preserves the recorded current position, tick, HP and enemies but resets transients', () => {
  const replay = room([7.5,4.5,6,6,0], [[12.5,6.5,2,4,.38]]);
  const chosen: Frame = {tick:324, player:[6.3,3.2,3,6,21], enemies:[[8.1,5.2,2,2,.38]], shots:[[7.2,3.2]], bullets:[[7.7,5.3]]};
  const game = new KilnrunGame(replay, chosen);
  assert.deepEqual(game.frame, {...chosen, shots:[], bullets:[]});
  ticks(game, 1, {...idle,moveX:1});
  assert.equal(game.frame.tick, 325);
  assert.equal(game.frame.player[2],3);
  assert.equal(game.frame.player[4],20);
  assert.ok(game.frame.player[0] > chosen.player[0]);
  assert.deepEqual(chosen.player,[6.3,3.2,3,6,21], 'takeover must not mutate replay');
  assert.equal(chosen.enemies[0][3], 2);
  const fresh = new KilnrunGame(replay);
  assert.deepEqual(fresh.frame,replay.runs[0].frames[0]);
});

test('takeover of a terminal frame retains the terminal phase', () => {
  const replay = room([2,2,6,6,0], [[10,5,2,4,.38]]);
  const initial = replay.runs[0].frames[0];
  assert.equal(new KilnrunGame(replay, {...initial, player:[2,2,0,6,0]}).phase, 'death');
  assert.equal(new KilnrunGame(replay, {...initial, enemies:[]}).phase,'clear');
  assert.equal(new KilnrunGame(replay, {...initial, tick:3600}).phase,'timeout');
});

test('the charger does not twitch while it follows a moving player', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/kilnrun-replay.json', import.meta.url), 'utf8')) as Replay;
  const start = data.runs[0].frames[0];
  const charger = start.enemies.find(e => e[2] === 2)!;
  const game = new KilnrunGame(data, {...start, player:[7.5,4.5,99,99,0], enemies:[charger]});
  let [x, y] = charger, heading: number | undefined, sharp = 0;
  for (let t = 0; t < 900; t++) {
    ticks(game, 1, {...idle, moveX: Math.sign(Math.round(Math.cos(t / 30))), moveY: Math.sign(Math.round(Math.sin(t / 30)))});
    const [nx, ny] = game.frame.enemies[0];
    if (Math.hypot(nx - x, ny - y) > 1e-6) {
      const next = Math.atan2(ny - y, nx - x);
      if (heading !== undefined && Math.cos(next - heading) < .8) sharp++;
      heading = next;
    }
    [x, y] = [nx, ny];
  }
  assert.ok(sharp <= 20, `${sharp} sharp turns in 15 seconds`);
});

test('drawing between ticks moves things part of the way', () => {
  const game = new KilnrunGame(room([2.5,4.5,6,6,0], [[12.5,7.5,1,99,.38]]));
  ticks(game, 1, {...idle, moveX:1});
  const from = game.frame.player[0];
  game.step(1000/60 * 1.5, {...idle, moveX:1});
  const to = game.frame.player[0];
  assert.ok(to > from);
  assert.ok(Math.abs(game.view.player[0] - (from + to) / 2) < 1e-6);
});

test('enemies change speed and direction gradually, whether the player moves or stands still', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/kilnrun-replay.json', import.meta.url), 'utf8')) as Replay;
  const open = Array.from({length: data.width * data.height}, (_, i) => [i % data.width, Math.floor(i / data.width)])
    .filter(([x, y]) => !data.blocks.some(([bx, by]) => bx === x && by === y));
  for (const moving of [true, false]) for (const [kind, radius] of [[0, .33], [2, .38]]) for (const [cx, cy] of open.filter((_, i) => i % 9 === 0)) {
    const game = new KilnrunGame(data, {tick:0, player:[7.5,4.5,99,99,0], enemies:[[cx + .5, cy + .5, kind, 9, radius]], shots:[], bullets:[]});
    let [x, y] = game.frame.enemies[0], vx = 0, vy = 0;
    for (let t = 0; t < 400; t++) {
      ticks(game, 1, moving ? {...idle, moveX: Math.sign(Math.round(Math.cos(t / 30))), moveY: Math.sign(Math.round(Math.sin(t / 30)))} : idle);
      const [nx, ny] = game.frame.enemies[0];
      const jolt = Math.hypot(nx - x - vx, ny - y - vy);
      assert.ok(jolt < .04, `kind ${kind} from ${cx},${cy} jolts by ${jolt.toFixed(3)} at tick ${t}`);
      [vx, vy, x, y] = [nx - x, ny - y, nx, ny];
    }
  }
});
