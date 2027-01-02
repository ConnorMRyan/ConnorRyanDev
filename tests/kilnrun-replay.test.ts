import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { frameAtTick, smoothFrame, timeLabel, type Replay } from '../src/live/kilnrunReplay.ts';
import { KilnrunGame } from '../src/live/kilnrunGame.ts';

const data = JSON.parse(readFileSync(new URL('../src/data/kilnrun-replay.json', import.meta.url), 'utf8')) as Replay;

test('the two recorded trajectories begin on the same first held-out level', () => {
  assert.equal(data.schema, 1);
  assert.equal(data.levelSeed, 1_000_000);
  assert.deepEqual(data.runs.map(r => r.policy), ['bot', 'random']);
  assert.deepEqual(data.runs[0].frames[0], data.runs[1].frames[0]);
  assert.equal(data.width, 15);
  assert.equal(data.height, 9);
  assert.ok(data.blocks.every(([x, y]) => x >= 0 && x < data.width && y >= 0 && y < data.height));
});

test('terminal frames record the genuine outcome without an autoreset', () => {
  const [bot, random] = data.runs;
  assert.equal(bot.outcome, 'clear');
  assert.equal(bot.durationTicks, 551);
  assert.equal(bot.frames.at(-1)?.enemies.length, 0);
  assert.equal(bot.frames.at(-1)?.player[2], 5);
  assert.equal(random.outcome, 'death');
  assert.equal(random.durationTicks, 998);
  assert.equal(random.frames.at(-1)?.player[2], 0);
  for (const run of data.runs) {
    assert.equal(run.frames.at(-1)?.tick, run.durationTicks);
    assert.ok(run.frames.every((f, i) => i === 0 || f.tick > run.frames[i-1].tick));
    assert.deepEqual(frameAtTick(run, run.durationTicks + 100), run.frames.at(-1));
  }
});

test('scrubbing picks the prior recorded sample and takeover preserves this displayed state', () => {
  const run = data.runs[0];
  const f = frameAtTick(run, 303);
  assert.equal(f.tick, 296);
  assert.equal(timeLabel(f.tick, 60), '0:04');
  const game = new KilnrunGame(data, f);
  assert.deepEqual(game.frame.player, f.player);
  assert.deepEqual(game.frame.enemies, f.enemies);
  assert.equal(game.frame.tick, f.tick);
  assert.equal(game.frame.shots.length, 0);
  assert.equal(game.frame.bullets.length, 0);
  const fresh = new KilnrunGame(data);
  assert.equal(fresh.frame.tick, 0);
  assert.deepEqual(fresh.frame.player, run.frames[0].player);
});

test('the browser player can move in at least one direction from every nonterminal recorded frame', () => {
  for (const run of data.runs) for (const f of run.frames) {
    if (f.tick >= run.durationTicks) continue;
    const moved = [[1,0], [-1,0], [0,1], [0,-1]].some(([moveX, moveY]) => {
      const game = new KilnrunGame(data, f);
      game.step(1000/60, {moveX, moveY, shootX:0, shootY:0});
      return game.frame.player[0] !== f.player[0] || game.frame.player[1] !== f.player[1];
    });
    assert.ok(moved, `${run.policy} tick ${f.tick}`);
  }
});

test('smooth playback passes through every recorded position and stays between them', () => {
  const run = data.runs[0];
  run.frames.slice(0, -1).forEach((f, i) => {
    assert.deepEqual(smoothFrame(run, f.tick), f);
    const next = run.frames[i + 1];
    const mid = smoothFrame(run, (f.tick + next.tick) / 2).player[0];
    assert.ok(Math.abs(mid - (f.player[0] + next.player[0]) / 2) < 1e-9);
  });
});

test('smooth playback never confuses one enemy with another when the recorded order changes', () => {
  for (const run of data.runs) for (let tick = 0; tick < run.durationTicks; tick++) {
    const charger = (t: number) => smoothFrame(run, t).enemies.find(e => e[2] === 2);
    const a = charger(tick), b = charger(tick + 1);
    if (a && b) assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < .2, `${run.policy} jumps at tick ${tick}`);
  }
});
