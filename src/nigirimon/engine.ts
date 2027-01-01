// The battle engine, ported from the Java in https://github.com/ConnorMRyan/PokeMaven.
// tests/engine.test.ts checks its damage rolls against ones recorded from the Java.

export const TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon',
] as const;
export type Type = (typeof TYPES)[number];

/** Rows attack, columns defend, both in TYPES order. */
const CHART: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 0, 1],
  [1, 0.5, 0.5, 1, 2, 2, 1, 1, 1, 1, 1, 2, 0.5, 1, 0.5],
  [1, 2, 0.5, 1, 0.5, 1, 1, 1, 2, 1, 1, 1, 2, 1, 0.5],
  [1, 1, 2, 0.5, 0.5, 1, 1, 1, 0, 2, 1, 1, 1, 1, 0.5],
  [1, 0.5, 2, 1, 0.5, 1, 1, 0.5, 2, 0.5, 1, 0.5, 2, 1, 0.5],
  [1, 1, 0.5, 1, 2, 0.5, 1, 1, 1, 2, 1, 1, 1, 1, 2],
  [2, 1, 1, 1, 1, 2, 1, 0.5, 1, 0.5, 0.5, 0.5, 2, 0, 1],
  [1, 1, 1, 1, 2, 1, 1, 0.5, 0.5, 1, 1, 2, 0.5, 0.5, 1],
  [1, 2, 1, 2, 0.5, 1, 1, 2, 1, 0, 1, 0.5, 2, 1, 1],
  [1, 1, 1, 0.5, 2, 1, 2, 1, 1, 1, 1, 2, 0.5, 1, 1],
  [1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 0.5, 1, 1, 1, 1],
  [1, 0.5, 1, 1, 2, 1, 0.5, 2, 1, 0.5, 2, 1, 1, 0.5, 1],
  [1, 2, 1, 1, 1, 2, 0.5, 1, 0.5, 2, 1, 2, 1, 1, 1],
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 2, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
];

/** As in Generation 1, a move's type decides whether it uses attack or special. */
const SPECIAL: readonly Type[] = ['fire', 'water', 'electric', 'grass', 'ice', 'psychic', 'dragon'];

export const isSpecial = (move: Move) => move.type !== undefined && SPECIAL.includes(move.type);

export const LEVEL = 50;
export const TEAM_SIZE = 3;
export const POTION_HEAL = 60;
const SWITCH_PRIORITY = 6;

export type Stat = 'atk' | 'def' | 'spc' | 'spd';
export type Stats = Record<Stat, number>;

export interface Move {
  name: string;
  pp: number;
  /** No type means the move ignores matchups. */
  type?: Type;
  power?: number;
  accuracy?: number;
  priority?: number;
  burns?: boolean;
  boost?: { stat: Stat; by: number; target: 'self' | 'foe' };
}

export interface Species {
  id: string;
  name: string;
  topping: string;
  types: readonly [Type] | readonly [Type, Type];
  base: Stats & { hp: number };
  moves: readonly Move[];
}

export interface Monster {
  species: Species;
  maxHp: number;
  hp: number;
  stats: Stats;
  stages: Stats;
  burned: boolean;
  pp: number[];
}

export interface Team {
  monsters: Monster[];
  active: number;
  potions: number;
}

export type Side = 'player' | 'foe';
export type Battle = Record<Side, Team>;

export type Action =
  | { kind: 'move'; index: number }
  | { kind: 'switch'; index: number }
  | { kind: 'potion' };

/** One thing that happened, with the battle as it stood right after. */
export interface Step {
  text: string;
  battle: Battle;
  hit?: Side;
}

export interface Rng {
  /** A whole number from 0 up to, but not including, n. */
  int(n: number): number;
}
export const random: Rng = { int: (n) => Math.floor(Math.random() * n) };

/** What a monster does once every move is out of PP, so a battle always ends. */
export const STRUGGLE: Move = { name: 'Flail', pp: Infinity, power: 40, accuracy: 100 };

export const other = (side: Side): Side => (side === 'player' ? 'foe' : 'player');
export const activeOf = (team: Team): Monster => team.monsters[team.active];
export const fainted = (m: Monster) => m.hp <= 0;
export const defeated = (team: Team) => team.monsters.every(fainted);

export function effectiveness(type: Type | undefined, target: Species): number {
  if (!type) return 1;
  const row = CHART[TYPES.indexOf(type)];
  return target.types.reduce((total, t) => total * row[TYPES.indexOf(t)], 1);
}

/** Assumes the best possible training, as the Java does. */
export const convertBaseStat = (base: number, level = LEVEL) =>
  Math.floor((((base + 15) * 2 + 63) * level) / 100) + 5;

const STAGE_PERCENT = [25, 28, 33, 40, 50, 66, 100, 150, 200, 250, 300, 350, 400];

export function stat(m: Monster, name: Stat): number {
  const staged = Math.floor((m.stats[name] * STAGE_PERCENT[m.stages[name] + 6]) / 100);
  return name === 'atk' && m.burned ? Math.floor(staged / 2) : staged;
}

export function createMonster(species: Species): Monster {
  const { hp, ...base } = species.base;
  const maxHp = convertBaseStat(hp) + 5 + LEVEL;
  return {
    species,
    maxHp,
    hp: maxHp,
    stats: {
      atk: convertBaseStat(base.atk),
      def: convertBaseStat(base.def),
      spc: convertBaseStat(base.spc),
      spd: convertBaseStat(base.spd),
    },
    stages: { atk: 0, def: 0, spc: 0, spd: 0 },
    burned: false,
    pp: species.moves.map((m) => m.pp),
  };
}

export const createTeam = (species: readonly Species[]): Team => ({
  monsters: species.map(createMonster),
  active: 0,
  potions: 1,
});

const outOfPp = (m: Monster) => m.pp.every((pp) => pp <= 0);

export const moveAt = (m: Monster, index: number): Move =>
  outOfPp(m) ? STRUGGLE : m.species.moves[index];

function damageFor(move: Move, user: Monster, target: Monster, roll: number, crit: boolean): number {
  const special = isSpecial(move);
  const attack = stat(user, special ? 'spc' : 'atk');
  const defense = stat(target, special ? 'spc' : 'def');
  const sameType = move.type && user.species.types.includes(move.type) ? 1.5 : 1;
  const modifier = ((217 + roll) / 255) * sameType * effectiveness(move.type, target.species);
  const levelTerm = (2 * LEVEL * (crit ? 2 : 1)) / 5 + 2;
  return Math.round(((levelTerm * move.power! * (attack / defense)) / 50 + 2) * modifier);
}

/** Rolls to hit, then for damage, then for a critical hit. Null is a miss. */
export function rollDamage(move: Move, user: Monster, target: Monster, rng: Rng) {
  if (rng.int(256) >= Math.floor(((move.accuracy ?? 100) * 256) / 100)) return null;
  const roll = rng.int(38);
  // Faster monsters land more critical hits.
  const crit = rng.int(256) < Math.min(255, Math.floor(user.stats.spd / 2));
  return { damage: damageFor(move, user, target, roll, crit), crit };
}

export function isLegal(team: Team, action: Action): boolean {
  const user = activeOf(team);
  if (action.kind === 'switch') {
    const next = team.monsters[action.index];
    return next !== undefined && action.index !== team.active && !fainted(next);
  }
  if (fainted(user)) return false;
  if (action.kind === 'potion') return team.potions > 0 && user.hp < user.maxHp;
  return outOfPp(user) || user.pp[action.index] > 0;
}

function priority(team: Team, action: Action): number {
  if (action.kind === 'switch') return SWITCH_PRIORITY;
  if (action.kind === 'potion') return 0;
  return moveAt(activeOf(team), action.index).priority ?? 0;
}

const STAT_NAMES: Record<Stat, string> = { atk: 'attack', def: 'defense', spc: 'special', spd: 'speed' };

/** Plays one turn on a copy of the battle and returns every step of it, in order. */
export function resolveTurn(start: Battle, actions: Record<Side, Action>, rng: Rng = random): Step[] {
  const battle = structuredClone(start);
  const steps: Step[] = [];
  const say = (text: string, hit?: Side) => steps.push({ text, hit, battle: structuredClone(battle) });
  const label = (side: Side) => (side === 'foe' ? 'The rival’s ' : '') + activeOf(battle[side]).species.name;

  const order = (['player', 'foe'] as Side[]).sort(
    (a, b) =>
      priority(battle[b], actions[b]) - priority(battle[a], actions[a]) ||
      stat(activeOf(battle[b]), 'spd') - stat(activeOf(battle[a]), 'spd'),
  );

  for (const side of order) {
    const action = actions[side];
    const team = battle[side];
    const user = activeOf(team);
    const target = activeOf(battle[other(side)]);
    if (fainted(user) || !isLegal(team, action)) continue;

    if (action.kind === 'switch') {
      sendOut(team, action.index);
      say(side === 'player' ? `Go, ${label(side)}!` : `The rival sent out ${activeOf(team).species.name}.`);
      continue;
    }
    if (action.kind === 'potion') {
      team.potions -= 1;
      user.hp = Math.min(user.maxHp, user.hp + POTION_HEAL);
      say(`${label(side)} drank a cup of green tea and recovered.`);
      continue;
    }

    if (fainted(target)) continue;
    const move = moveAt(user, action.index);
    if (move !== STRUGGLE) user.pp[action.index] -= 1;
    say(`${label(side)} used ${move.name}.`);

    if (move.boost) {
      const { stat: name, by, target: on } = move.boost;
      const affectedSide = on === 'self' ? side : other(side);
      const affected = activeOf(battle[affectedSide]);
      const before = affected.stages[name];
      affected.stages[name] = Math.max(-6, Math.min(6, before + by));
      const change = affected.stages[name] === before ? 'won’t change any more' : by > 0 ? 'rose' : 'fell';
      say(`${label(affectedSide)}’s ${STAT_NAMES[name]} ${change}.`);
      continue;
    }

    const result = rollDamage(move, user, target, rng);
    if (!result) {
      say('It missed.');
      continue;
    }
    const matchup = effectiveness(move.type, target.species);
    if (matchup === 0) {
      say(`It doesn’t affect ${label(other(side))}.`);
      continue;
    }
    target.hp = Math.max(0, target.hp - result.damage);
    const notes = [
      result.crit && 'Critical hit!',
      matchup > 1 && 'It’s super effective!',
      matchup < 1 && 'It’s not very effective.',
    ].filter(Boolean);
    say([`${result.damage} damage.`, ...notes].join(' '), other(side));
    if (fainted(target)) {
      say(`${label(other(side))} fainted.`);
    } else if (move.burns && !target.burned) {
      target.burned = true;
      say(`${label(other(side))} was burned. Its attack is halved.`);
    }
  }

  for (const side of ['player', 'foe'] as Side[]) {
    const m = activeOf(battle[side]);
    if (!m.burned || fainted(m) || defeated(battle[other(side)])) continue;
    m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
    say(`${label(side)} is hurt by its burn.`, side);
    if (fainted(m)) say(`${label(side)} fainted.`);
  }
  return steps;
}

/** Stat changes wear off when a monster comes back in. Burns don't. */
function sendOut(team: Team, index: number) {
  team.active = index;
  activeOf(team).stages = { atk: 0, def: 0, spc: 0, spd: 0 };
}

/** Replaces a fainted monster, which doesn't use up a turn. */
export function replace(battle: Battle, side: Side, index: number): Battle {
  const next = structuredClone(battle);
  sendOut(next[side], index);
  return next;
}

/** Average damage, allowing for misses, for the computer to compare its options. */
function expectedDamage(move: Move, user: Monster, target: Monster): number {
  if (!move.power) return 0;
  return (damageFor(move, user, target, 19, false) * (move.accuracy ?? 100)) / 100;
}

const bestDamage = (user: Monster, target: Monster) =>
  Math.max(...user.species.moves.map((m, i) => (user.pp[i] > 0 ? expectedDamage(m, user, target) : 0)));

export function chooseReplacement(team: Team, target: Monster): number {
  const options = team.monsters.map((m, i) => ({ i, m })).filter(({ m }) => !fainted(m));
  return options.reduce((a, b) => (bestDamage(b.m, target) > bestDamage(a.m, target) ? b : a)).i;
}

export function chooseAction(battle: Battle, side: Side, rng: Rng = random): Action {
  const team = battle[side];
  const user = activeOf(team);
  const target = activeOf(battle[other(side)]);
  const best = bestDamage(user, target);
  const canFinish = best >= target.hp;

  if (!canFinish && user.hp < user.maxHp * 0.3 && team.potions > 0) return { kind: 'potion' };

  const boost = user.species.moves.findIndex((m, i) => m.boost && user.pp[i] > 0);
  if (!canFinish && boost >= 0 && user.hp > user.maxHp * 0.7 && rng.int(4) === 0) {
    return { kind: 'move', index: boost };
  }
  const index = user.species.moves.findIndex(
    (m, i) => user.pp[i] > 0 && expectedDamage(m, user, target) === best,
  );
  return { kind: 'move', index: Math.max(0, index) };
}
