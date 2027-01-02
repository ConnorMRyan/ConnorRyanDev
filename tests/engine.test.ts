import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  activeOf, chooseAction, chooseReplacement, createMonster, createTeam, defeated, fainted, isLegal, other,
  replace, resolveTurn, rollDamage, stat, TYPES,
  type Action, type Battle, type Rng, type Side, type Species, type Type,
} from '../src/nigirimon/engine.ts';
import { ROSTER } from '../src/nigirimon/roster.ts';

/** java.util.Random, so a seed gives the same rolls here as in the Java. */
function javaRandom(seed: number): Rng {
  const mask = (1n << 48n) - 1n;
  let state = (BigInt(seed) ^ 0x5deece66dn) & mask;
  const next31 = () => {
    state = (state * 0x5deece66dn + 0xbn) & mask;
    return Number(state >> 17n);
  };
  return {
    int(n) {
      if ((n & -n) === n) return Number((BigInt(n) * BigInt(next31())) >> 31n);
      for (;;) {
        const bits = next31();
        const value = bits % n;
        if (bits - value + (n - 1) < 2 ** 31) return value;
      }
    },
  };
}

/** Always hits, never crits, and rolls full damage. */
const steady: Rng = { int: (n) => (n === 38 ? 37 : n === 256 ? 100 : n - 1) };
const byId = (id: string) => ROSTER.find((s) => s.id === id)!;
const battleOf = (player: string[], foe: string[]): Battle => ({
  player: createTeam(player.map(byId)),
  foe: createTeam(foe.map(byId)),
});
const use = (index: number): Action => ({ kind: 'move', index });
const last = (steps: { battle: Battle }[]) => steps.at(-1)!.battle;

test('damage rolls match the Java engine', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/java-damage.json', import.meta.url), 'utf8'));
  assert.equal(cases.length, 300);
  const species = ([hp, atk, def, spc, spd]: number[], one: number, two: number): Species => ({
    id: '', name: '', topping: '', moves: [], base: { hp, atk, def, spc, spd },
    types: two === 15 ? [TYPES[one]] : [TYPES[one], TYPES[two]],
  });
  for (const [u, t, u1, u2, t1, t2, type, power, accuracy, seed, totalHp, damage] of cases) {
    const user = createMonster(species(u, u1, u2));
    const target = createMonster(species(t, t1, t2));
    assert.equal(target.maxHp, totalHp);
    const move = { name: '', pp: 1, type: TYPES[type] as Type, power, accuracy };
    assert.equal(rollDamage(move, user, target, javaRandom(seed))?.damage ?? -1, damage, `seed ${seed}`);
  }
});

test('boosting the target’s defenses lowers the damage of every recorded attack', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/java-damage.json', import.meta.url), 'utf8'));
  let landed = 0;
  for (const [u, t, u1, u2, t1, t2, type, power, accuracy, seed, , damage] of cases) {
    if (damage <= 0) continue;
    const species = ([hp, atk, def, spc, spd]: number[], one: number, two: number): Species => ({
      id: '', name: '', topping: '', moves: [], base: { hp, atk, def, spc, spd },
      types: two === 15 ? [TYPES[one]] : [TYPES[one], TYPES[two]],
    });
    const target = createMonster(species(t, t1, t2));
    target.stages.def = target.stages.spc = 2;
    const move = { name: '', pp: 1, type: TYPES[type] as Type, power, accuracy };
    assert.ok(rollDamage(move, createMonster(species(u, u1, u2)), target, javaRandom(seed))!.damage < damage, `seed ${seed}`);
    landed++;
  }
  assert.equal(landed, 247);
});

test('the faster monster moves first', () => {
  const steps = resolveTurn(battleOf(['tamagolem'], ['unagizap']), { player: use(2), foe: use(0) }, steady);
  assert.match(steps[0].text, /rival’s Unagizap used/);
});

test('a priority move beats speed', () => {
  const steps = resolveTurn(battleOf(['sakeshi'], ['unagizap']), { player: use(2), foe: use(0) }, steady);
  assert.match(steps[0].text, /^Sakeshi used Quick Bite/);
});

test('switching happens before the attack, which hits the newcomer', () => {
  const end = last(resolveTurn(battleOf(['sakeshi', 'norikage'], ['unagizap']), { player: { kind: 'switch', index: 1 }, foe: use(0) }, steady));
  assert.equal(end.player.active, 1);
  assert.equal(end.player.monsters[0].hp, end.player.monsters[0].maxHp);
  assert.ok(end.player.monsters[1].hp < end.player.monsters[1].maxHp);
});

/** Always hits, and every side effect takes hold. Sleep lasts the longest it can. */
const unlucky: Rng = { int: (n) => (n === 38 ? 37 : n === 100 ? 0 : n === 256 ? 100 : n - 1) };
const finalText = (steps: { text: string }[]) => steps.at(-1)!.text;
const rest: Action = { kind: 'switch', index: 0 };

test('a burn halves attack and hurts at the end of the turn', () => {
  const battle = battleOf(['wasabuff'], ['tamagolem']);
  const steps = resolveTurn(battle, { player: use(0), foe: use(3) }, unlucky);
  const golem = activeOf(last(steps).foe);
  assert.equal(golem.status, 'burn');
  assert.equal(stat(golem, 'atk'), Math.floor(golem.stats.atk / 2));
  assert.match(steps.at(-1)!.text, /hurt by its burn/);
});

test('poison hurts more than a burn, and poison types shrug it off', () => {
  const hurt = last(resolveTurn(battleOf(['unibarb'], ['sakeshi']), { player: use(3), foe: rest }, unlucky)).foe;
  assert.equal(activeOf(hurt).hp, activeOf(hurt).maxHp - Math.floor(activeOf(hurt).maxHp / 8));
  const immune = last(resolveTurn(battleOf(['unibarb'], ['fugufu']), { player: use(3), foe: rest }, unlucky)).foe;
  assert.equal(activeOf(immune).status, undefined);
});

test('a sleeping creature loses two turns at most, then acts', () => {
  let battle = last(resolveTurn(battleOf(['takogeist'], ['sakeshi']), { player: use(3), foe: rest }, unlucky));
  const seen: boolean[] = [];
  for (let i = 0; i < 3; i++) {
    const steps = resolveTurn(battle, { player: rest, foe: use(0) }, unlucky);
    seen.push(steps.some((s) => /used Upstream Rush/.test(s.text)));
    battle = last(steps);
  }
  assert.deepEqual(seen, [false, false, true]);
  assert.equal(activeOf(battle.foe).pp[0], activeOf(battle.foe).species.moves[0].pp - 1, 'sleeping costs no PP');
});

test('numbness halves speed and sometimes costs a turn', () => {
  const battle = last(resolveTurn(battleOf(['ikazuchi'], ['sakeshi']), { player: use(3), foe: rest }, unlucky));
  const foe = activeOf(battle.foe);
  assert.equal(stat(foe, 'spd'), Math.floor(foe.stats.spd / 2));
  const stuck = resolveTurn(battle, { player: rest, foe: use(0) }, { int: () => 0 });
  assert.match(finalText(stuck), /too numb to move/);
});

test('draining and healing never go past full health', () => {
  const battle = battleOf(['norikage'], ['sakeshi']);
  activeOf(battle.player).hp -= 5;
  const drained = last(resolveTurn(battle, { player: use(0), foe: rest }, steady)).player;
  assert.equal(activeOf(drained).hp, activeOf(drained).maxHp);

  const healer = battleOf(['garirin'], ['sakeshi']);
  activeOf(healer.player).hp = 1;
  const healed = activeOf(last(resolveTurn(healer, { player: use(3), foe: rest }, steady)).player);
  assert.equal(healed.hp, 1 + Math.floor(healed.maxHp / 2));
});

test('tea cures a status, even at full health', () => {
  const battle = battleOf(['sakeshi'], ['norikage']);
  activeOf(battle.player).status = 'numb';
  assert.ok(isLegal(battle.player, { kind: 'potion' }));
  assert.equal(activeOf(last(resolveTurn(battle, { player: { kind: 'potion' }, foe: rest }, steady)).player).status, undefined);
});

test('ghosts are immune to normal moves', () => {
  const end = last(resolveTurn(battleOf(['tamagolem'], ['takogeist']), { player: use(2), foe: use(3) }, steady));
  assert.equal(activeOf(end.foe).hp, activeOf(end.foe).maxHp);
});

test('defense boosts reduce damage', () => {
  const battle = battleOf(['ebiblade'], ['norikage']);
  const idle: Action = { kind: 'switch', index: 0 };
  const plain = last(resolveTurn(battle, { player: use(1), foe: idle }, steady));
  activeOf(battle.foe).stages.def = 2;
  const boosted = last(resolveTurn(battle, { player: use(1), foe: idle }, steady));
  assert.ok(activeOf(boosted.foe).hp > activeOf(plain.foe).hp);
});

test('illegal actions are refused', () => {
  const { player } = battleOf(['sakeshi', 'norikage'], ['unagizap']);
  assert.equal(isLegal(player, { kind: 'switch', index: 0 }), false);
  assert.equal(isLegal(player, { kind: 'potion' }), false);
  activeOf(player).pp[0] = 0;
  assert.equal(isLegal(player, use(0)), false);
  activeOf(player).pp.fill(0);
  assert.equal(isLegal(player, use(0)), true, 'Flail is always available');
});

test('the computer picks its strongest move', () => {
  const battle = battleOf(['wasabuff'], ['sakeshi']);
  assert.deepEqual(chooseAction(battle, 'foe', { int: () => 1 }), use(0));
});

test('the computer leaves a bad matchup, but not for somebody who can’t take a hit', () => {
  // Water against fire, with a fire creature in and a grass one waiting.
  const battle = battleOf(['sakeshi'], ['wasabuff', 'norikage']);
  assert.deepEqual(chooseAction(battle, 'foe', steady), { kind: 'switch', index: 1 });
  battle.foe.monsters[1].hp = 20;
  assert.notEqual(chooseAction(battle, 'foe', steady).kind, 'switch');
});

test('the computer stays in when it can finish the fight', () => {
  const battle = battleOf(['sakeshi'], ['wasabuff', 'norikage']);
  battle.player.monsters[0].hp = 1;
  assert.equal(chooseAction(battle, 'foe', steady).kind, 'move');
});

test('resolving a turn leaves the original battle alone', () => {
  const battle = battleOf(['sakeshi'], ['wasabuff']);
  const before = structuredClone(battle);
  resolveTurn(battle, { player: use(0), foe: use(0) }, steady);
  assert.deepEqual(battle, before);
});

/** Plays the computer against itself and returns the winner. */
function play(a: Species[], b: Species[], rng: Rng): { winner: Side; turns: number } {
  let battle: Battle = { player: createTeam(a), foe: createTeam(b) };
  for (let turns = 1; turns < 500; turns++) {
    battle = last([{ battle }, ...resolveTurn(battle, { player: chooseAction(battle, 'player', rng), foe: chooseAction(battle, 'foe', rng) }, rng)]);
    for (const side of ['player', 'foe'] as Side[]) {
      if (defeated(battle[side])) return { winner: other(side), turns };
    }
    for (const side of ['player', 'foe'] as Side[]) {
      if (fainted(activeOf(battle[side]))) battle = replace(battle, side, chooseReplacement(battle[side], activeOf(battle[other(side)])));
    }
  }
  throw new Error('The battle never ended');
}

test('every battle ends, and no creature is hopeless or unbeatable', () => {
  const rng = javaRandom(2020);
  const record = new Map(ROSTER.map((s) => [s.id, { won: 0, played: 0 }]));
  let turns = 0;
  const games = 1500;
  for (let i = 0; i < games; i++) {
    const deck = ROSTER.map((s) => ({ s, k: rng.int(1e6) })).sort((x, y) => x.k - y.k).map(({ s }) => s);
    const [a, b] = [deck.slice(0, 3), deck.slice(3, 6)];
    const result = play(a, b, rng);
    turns += result.turns;
    for (const [team, side] of [[a, 'player'], [b, 'foe']] as const) {
      for (const s of team) {
        const r = record.get(s.id)!;
        r.played++;
        if (result.winner === side) r.won++;
      }
    }
  }
  const rates = [...record].map(([id, r]) => [id, Math.round((100 * r.won) / r.played)] as const);
  if (process.env.SHOW_BALANCE) console.log(Object.fromEntries(rates), 'turns', turns / games);
  for (const [id, rate] of rates) assert.ok(rate >= 35 && rate <= 65, `${id} wins ${rate}%`);
});
