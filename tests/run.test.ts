import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUSHI } from '../src/nigirimon/cast.ts';
import { random } from '../src/nigirimon/engine.ts';
import {
  battleFor, CHEFS, COURSES, EMPTY_SAVE, FULL_TEAM, leadWith, newRun, parseSave, perksOf, takeReward, winCourse, type Reward,
} from '../src/nigirimon/run.ts';

const start = () => newRun(SUSHI, ['sakeshi', 'wasabuff', 'norikage'], random);

test('a run visits every chef, and rivals never bring a creature you have', () => {
  let run = start();
  for (let course = 0; course < COURSES; course++) {
    assert.equal(run.course, course);
    assert.equal(run.rival.team.length, CHEFS[course].size);
    const everyone = [...run.team.map((m) => m.id), ...run.rival.team];
    assert.equal(new Set(everyone).size, everyone.length);
    run = winCourse(SUSHI, run, battleFor(SUSHI, run), random);
    if (course < COURSES - 1) {
      assert.equal(run.offers.length, 3);
      run = takeReward(SUSHI, run, run.offers.find((o) => o.kind === 'invite') ?? run.offers[0], random);
      assert.ok(run.team.length <= FULL_TEAM);
    }
  }
  assert.equal(run.course, COURSES);
});

test('damage carries over, less what a rest gives back', () => {
  const run = start();
  const end = battleFor(SUSHI, run);
  end.player.monsters[0].hp = 0;
  end.player.potions = 0;
  const next = winCourse(SUSHI, run, end, random);
  assert.equal(next.team[0].health, 0.6);
  assert.equal(next.team[1].health, 1);
  assert.equal(battleFor(SUSHI, next).player.potions, 0);
});

test('inviting the next rival’s creature sends them to find another', () => {
  const run = start();
  const id = run.rival.team[0];
  const next = takeReward(SUSHI, run, { kind: 'invite', id }, random);
  assert.ok(next.team.some((m) => m.id === id));
  assert.ok(!next.rival.team.includes(id));
  assert.equal(new Set(next.rival.team).size, run.rival.team.length);
});

test('condiments add up, and raise stats', () => {
  const perks = perksOf(['soy', 'soy', 'miso', 'lemon']);
  assert.equal(perks.boosts.atk, 0.24);
  assert.equal(perks.regen, 1 / 16);
  assert.ok(perks.guard);
  const run = { ...start(), condiments: ['soy' as const] };
  assert.ok(battleFor(SUSHI, run).player.monsters[0].stats.atk > battleFor(SUSHI, start()).player.monsters[0].stats.atk);
});

test('the chosen creature goes first', () => {
  assert.deepEqual(leadWith(start(), 'norikage').team.map((m) => m.id), ['norikage', 'sakeshi', 'wasabuff']);
});

test('a save comes back whole, and a broken one is ignored', () => {
  const offers: Reward[] = [{ kind: 'tea' }, { kind: 'condiment', id: 'chili' }, { kind: 'invite', id: 'ikurai' }];
  const save = { run: { ...start(), offers }, best: 3, finished: ['ikurai'] };
  assert.deepEqual(parseSave(SUSHI, JSON.stringify(save)), save);
  assert.deepEqual(parseSave(SUSHI, null), EMPTY_SAVE);
  assert.deepEqual(parseSave(SUSHI, 'nonsense'), EMPTY_SAVE);
  for (const change of [{ course: 99 }, { team: [{ id: 'nobody', health: 1 }] }, { offers: [{ kind: 'condiment', id: 'toString' }] }, { rival: null }]) {
    assert.equal(parseSave(SUSHI, JSON.stringify({ ...save, run: { ...save.run, ...change } })).run, undefined);
  }
});
