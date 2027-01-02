import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BOSS_ROOM,
  EMPTY,
  GRID_SIZE,
  GRID_WIDTH,
  START_CELL,
  START_ROOM,
  TREASURE_ROOM,
  buildFloorScenario,
  floorFrameAtTick,
  generateFloorGraph,
  isaacTimeLabel,
} from '../src/live/isaacFloor.ts';

test('floor generator produces a deterministic connected induced tree with distinct boss and treasure leaves', () => {
  const a = generateFloorGraph(2027, 5);
  const b = generateFloorGraph(2027, 5);
  assert.deepEqual(a, b);
  assert.equal(a.kind.length, GRID_SIZE);
  assert.equal(a.kind[START_CELL], START_ROOM);
  assert.equal(a.kind[a.bossCell], BOSS_ROOM);
  assert.equal(a.kind[a.treasureCell], TREASURE_ROOM);
  assert.notEqual(a.bossCell, a.treasureCell);
  assert.equal(a.kind.filter((k) => k !== EMPTY).length, 5);
});

test('controller-swap scenario starts identically and diverges on multi-room exploration', () => {
  const scenario = buildFloorScenario(2028, 5);
  const [endToEnd, swapped] = scenario.runs;
  assert.equal(endToEnd.policy, 'end_to_end');
  assert.equal(swapped.policy, 'controller_swap');
  assert.equal(endToEnd.frames[0].cell, START_CELL);
  assert.equal(swapped.frames[0].cell, START_CELL);
  assert.equal(endToEnd.outcome, 'timeout');
  assert.ok(endToEnd.roomsCleared >= 1, 'expected end-to-end arm to clear a combat room before stalling');
  assert.ok(swapped.roomsVisited >= 3, `expected swapped navigator to explore rooms, got ${swapped.roomsVisited}`);
  assert.ok(swapped.bossEntered, 'expected swapped navigator to reach the boss room');
  assert.equal(swapped.outcome, 'boss_win');
});

test('recorded frames keep monotonic ticks, final endpoint, and accurate binary-search lookup', () => {
  const scenario = buildFloorScenario(2027, 5);
  for (const run of scenario.runs) {
    assert.equal(run.frames[0].tick, 0);
    assert.equal(run.frames.at(-1)?.tick, run.durationTicks);
    for (let i = 1; i < run.frames.length; i++) {
      assert.ok(run.frames[i].tick > run.frames[i - 1].tick);
    }
    assert.deepEqual(floorFrameAtTick(run, run.durationTicks + 100), run.frames.at(-1));
  }
  assert.equal(isaacTimeLabel(90), '0:03');
  assert.equal(isaacTimeLabel(1830), '1:01');
});

test('floor generator clamps target sizes and always produces a single connected component', () => {
  for (const target of [2, 4, 5, 9, 25]) {
    const g = generateFloorGraph(1337 + target, target);
    const active = new Set<number>();
    g.kind.forEach((k, i) => {
      if (k !== EMPTY) active.add(i);
    });
    const expected = Math.max(4, Math.min(20, target));
    assert.equal(active.size, expected);
    // BFS from START_CELL must visit every active room
    const seen = new Set<number>([START_CELL]);
    const queue = [START_CELL];
    while (queue.length > 0) {
      const c = queue.shift()!;
      const x = c % GRID_WIDTH;
      const y = Math.floor(c / GRID_WIDTH);
      const neighbors = [
        x + 1 < GRID_WIDTH ? c + 1 : -1,
        x > 0 ? c - 1 : -1,
        y > 0 ? c - GRID_WIDTH : -1,
        c + GRID_WIDTH < GRID_SIZE ? c + GRID_WIDTH : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && active.has(n) && !seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    assert.equal(seen.size, active.size, `disconnected graph for target=${target}`);
  }
});

test('isaac-rl public source files stay clean-room', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
  const isaacFiles = [
    path.join(root, 'live/isaacFloor.ts'),
    path.join(root, 'pages/IsaacRL.tsx'),
    path.join(root, 'components/IsaacReplay.tsx'),
    path.join(root, 'components/IsaacRoom.tsx'),
  ];
  const forbidden = /\b(real-game|swf|actionscript|p-code)\b|decompil|reverse-engineer|\bflash\b/i;
  for (const file of isaacFiles) {
    const text = fs.readFileSync(file, 'utf-8');
    const hit = text.match(forbidden);
    assert.equal(hit, null, `clean-room guard triggered in ${path.basename(file)}: ${hit?.[0]}`);
  }
});
