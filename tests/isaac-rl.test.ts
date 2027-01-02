import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BOSS_ROOM,
  EMPTY,
  GRID_SIZE,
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
