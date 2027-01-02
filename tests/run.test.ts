import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUSHI } from '../src/nigirimon/cast.ts';
import { chooseAction, random, resolveTurn } from '../src/nigirimon/engine.ts';
import {
  battleFor, CHEFS, COURSES, EMPTY_SAVE, FULL_TEAM, leadWith, newRun, parseSave, perksOf, restoreBattle, saveBattle, takeReward, winCourse, type Reward,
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

test('a battle is picked up exactly where it was left', () => {
  const run = { ...start(), condiments: ['rice' as const] };
  let battle = battleFor(SUSHI, run);
  for (let turn = 0; turn < 2; turn++) {
    battle = resolveTurn(battle, { player: chooseAction(battle, 'player'), foe: { kind: 'move', index: 0 } }).at(-1)!.battle;
  }
  const save = JSON.stringify({ run, battle: saveBattle(battle), best: 0, finished: [] });
  const read = parseSave(SUSHI, save);
  assert.deepEqual(JSON.parse(JSON.stringify(restoreBattle(SUSHI, read.run!, read.battle!))), JSON.parse(JSON.stringify(battle)));
});

test('a saved battle that doesn’t fit is dropped, and the run is kept', () => {
  const run = start();
  const good = saveBattle(battleFor(SUSHI, run));
  const first = good.player.monsters[0];
  const withFirst = (change: object) => ({ ...good, player: { ...good.player, monsters: [{ ...first, ...change }, ...good.player.monsters.slice(1)] } });
  for (const battle of [{}, { player: null }, { ...good, foe: { ...good.foe, active: 9 } }, { ...good, foe: { ...good.foe, monsters: [] } },
    withFirst({ hp: 9999 }), withFirst({ hp: '5' }), withFirst({ pp: [99, 1, 1, 1] }), withFirst({ stages: {} }), withFirst({ status: 'toString' })]) {
    const read = parseSave(SUSHI, JSON.stringify({ run, battle, best: 0, finished: [] }));
    assert.equal(read.battle, undefined);
    assert.deepEqual(read.run, run);
  }
});

test('a full meal is only offered when somebody is hurt', () => {
  const run = start();
  for (let i = 0; i < 50; i++) {
    assert.ok(!winCourse(SUSHI, run, battleFor(SUSHI, run), random).offers.some((o) => o.kind === 'feast'));
  }
});
