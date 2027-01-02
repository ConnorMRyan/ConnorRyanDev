// The battle engine, ported from the Java in https://github.com/ConnorMRyan/PokeMaven.
// tests/engine.test.ts checks its damage rolls against ones recorded from the Java.
// Statuses, draining and healing work a little differently in the Java, and perks exist only here.

export const TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon',
  // Not in the Java. Only creatures from a visitor's own game have these, and they bring their own matchups.
  'dark', 'steel',
] as const;
export type Type = (typeof TYPES)[number];

/** Rows attack, columns defend, both in TYPES order. Anything left out is neutral. */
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
const SPECIAL: readonly Type[] = ['fire', 'water', 'electric', 'grass', 'ice', 'psychic', 'dragon', 'dark'];

export const isSpecial = (move: Move) => move.special ?? (move.type !== undefined && SPECIAL.includes(move.type));

export const LEVEL = 50;
export const TEAM_SIZE = 3;
export const POTION_HEAL = 60;
const SWITCH_PRIORITY = 6;

/** Resist is special defense, which the Java folds into special. */
export type Stat = 'atk' | 'def' | 'spc' | 'res' | 'spd';
export type Stats = Record<Stat, number>;

/** A creature has one of these at a time. Numbness is the Java's paralysis. */
export type Status = 'burn' | 'poison' | 'numb' | 'sleep';

export interface Move {
  name: string;
  pp: number;
  /** No type means the move ignores matchups. */
  type?: Type;
  power?: number;
  /** Some games decide this move by move, rather than by type. */
  special?: boolean;
  accuracy?: number;
  priority?: number;
  /** The chance, out of 100, of leaving the target with a status. */
  inflicts?: { status: Status; chance: number };
  /** Share of the damage dealt that heals the user. */
  drain?: number;
  /** Share of the damage dealt that the user takes too. */
  recoil?: number;
  /** Share of full HP that the user gets back. */
  heal?: number;
  boost?: { stat: Stat; by: number; target: 'self' | 'foe' };
}

export interface Species {
  id: string;
  name: string;
  topping: string;
  types: readonly [Type] | readonly [Type, Type];
  /** Without a resist, special covers both attacking and defending. */
  base: Omit<Stats, 'res'> & { hp: number; res?: number };
  moves: readonly Move[];
  /** How hard each type hits this creature, where that differs from the chart above. */
  takes?: Partial<Record<Type, number>>;
}

export interface Monster {
  species: Species;
  maxHp: number;
  hp: number;
  stats: Stats;
  stages: Stats;
  status?: Status;
  /** Turns still to be slept through. */
  sleep: number;
  pp: number[];
}

/** Lasting advantages a team can pick up. The run hands these out as condiments. */
export interface Perks {
  /** Added to a stat, as a share of it. */
  boosts: Partial<Record<Stat | 'hp', number>>;
  /** Share of full HP regained each turn. */
  regen: number;
  /** Extra damage on super effective hits, as a share. */
  zing: number;
  /** Keeps every status off the team. */
  guard: boolean;
}
export const NO_PERKS: Perks = { boosts: {}, regen: 0, zing: 0, guard: false };

export interface Team {
  monsters: Monster[];
  active: number;
  potions: number;
  perks: Perks;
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
  if (target.takes) return target.takes[type] ?? 1;
  const row = CHART[TYPES.indexOf(type)];
  return target.types.reduce((total, t) => total * (row?.[TYPES.indexOf(t)] ?? 1), 1);
}

/** The stat that special attacks are measured against. */
const shield = (m: Monster): Stat => (m.species.base.res === undefined ? 'spc' : 'res');

/** Assumes the best possible training, as the Java does. */
export const convertBaseStat = (base: number, level = LEVEL) =>
  Math.floor((((base + 15) * 2 + 63) * level) / 100) + 5;

const STAGE_PERCENT = [25, 28, 33, 40, 50, 66, 100, 150, 200, 250, 300, 350, 400];

export function stat(m: Monster, name: Stat): number {
  const staged = Math.floor((m.stats[name] * STAGE_PERCENT[m.stages[name] + 6]) / 100);
  const halved = (name === 'atk' && m.status === 'burn') || (name === 'spd' && m.status === 'numb');
  return halved ? Math.floor(staged / 2) : staged;
}

export function createMonster(species: Species, boosts: Perks['boosts'] = {}): Monster {
  const raise = (value: number, name: Stat | 'hp') => Math.floor(value * (1 + (boosts[name] ?? 0)));
  const of = (name: Exclude<Stat, 'res'>) => raise(convertBaseStat(species.base[name]), name);
  const maxHp = raise(convertBaseStat(species.base.hp) + 5 + LEVEL, 'hp');
  return {
    species,
    maxHp,
    hp: maxHp,
    stats: { atk: of('atk'), def: of('def'), spc: of('spc'), res: raise(convertBaseStat(species.base.res ?? species.base.spc), 'spc'), spd: of('spd') },
    stages: { atk: 0, def: 0, spc: 0, res: 0, spd: 0 },
    sleep: 0,
    pp: species.moves.map((m) => m.pp),
  };
}

export const createTeam = (species: readonly Species[], perks: Perks = NO_PERKS): Team => ({
  monsters: species.map((s) => createMonster(s, perks.boosts)),
  active: 0,
  potions: 1,
  perks,
});

const outOfPp = (m: Monster) => m.pp.every((pp) => pp <= 0);

export const moveAt = (m: Monster, index: number): Move =>
  outOfPp(m) ? STRUGGLE : m.species.moves[index];

function damageFor(move: Move, user: Monster, target: Monster, roll: number, crit: boolean): number {
  const special = isSpecial(move);
  const attack = stat(user, special ? 'spc' : 'atk');
  const defense = stat(target, special ? shield(target) : 'def');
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
  if (action.kind === 'potion') return team.potions > 0 && (user.hp < user.maxHp || user.status !== undefined);
  return outOfPp(user) || user.pp[action.index] > 0;
}

function priority(team: Team, action: Action): number {
  if (action.kind === 'switch') return SWITCH_PRIORITY;
  if (action.kind === 'potion') return 0;
  return moveAt(activeOf(team), action.index).priority ?? 0;
}

/** The types that a status never sticks to. */
const SHRUGS_OFF: Record<Status, readonly Type[]> = { burn: ['fire'], poison: ['poison', 'steel'], numb: ['electric'], sleep: [] };

export function canInflict(status: Status, target: Monster, perks: Perks): boolean {
  return !target.status && !perks.guard && !target.species.types.some((t) => SHRUGS_OFF[status].includes(t));
}

const INFLICTED: Record<Status, string> = {
  burn: 'was burned. Its attack is halved.',
  poison: 'was poisoned.',
  numb: 'went numb. It slows down and may lose turns.',
  sleep: 'fell asleep.',
};

const STAT_NAMES: Record<Stat, string> = { atk: 'attack', def: 'defense', spc: 'special', res: 'special defense', spd: 'speed' };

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
      user.status = undefined;
      say(`${label(side)} drank a cup of green tea and recovered.`);
      continue;
    }

    if (fainted(target)) continue;
    if (user.status === 'sleep') {
      if (user.sleep > 0) {
        user.sleep -= 1;
        say(`${label(side)} is fast asleep.`);
        continue;
      }
      user.status = undefined;
      say(`${label(side)} woke up.`);
    }
    if (user.status === 'numb' && rng.int(4) === 0) {
      say(`${label(side)} is too numb to move.`);
      continue;
    }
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

    if (move.heal) {
      const before = user.hp;
      user.hp = Math.min(user.maxHp, user.hp + Math.floor(user.maxHp * move.heal));
      say(user.hp > before ? `${label(side)} recovered ${user.hp - before} HP.` : 'It’s already at full health.');
      continue;
    }

    const inflict = (status: Status) => {
      target.status = status;
      if (status === 'sleep') target.sleep = 1 + rng.int(2);
      say(`${label(other(side))} ${INFLICTED[status]}`);
    };
    if (!move.power && move.inflicts) {
      const { status, chance } = move.inflicts;
      if (!canInflict(status, target, battle[other(side)].perks)) say(`It doesn’t affect ${label(other(side))}.`);
      else if (rng.int(100) >= chance) say('It missed.');
      else inflict(status);
      continue;
    }

    const result = rollDamage(move, user, target, rng);
    if (!result) {
      say('It missed.');
      continue;
    }
    const factor = effectiveness(move.type, target.species);
    if (factor === 0) {
      say(`It doesn’t affect ${label(other(side))}.`);
      continue;
    }
    const damage = factor > 1 ? Math.round(result.damage * (1 + team.perks.zing)) : result.damage;
    const dealt = Math.min(target.hp, damage);
    target.hp -= dealt;
    const notes = [
      result.crit && 'Critical hit!',
      factor > 1 && 'It’s super effective!',
      factor < 1 && 'It’s not very effective.',
    ].filter(Boolean);
    say([`${damage} damage.`, ...notes].join(' '), other(side));
    if (fainted(target)) {
      say(`${label(other(side))} fainted.`);
    } else if (
      move.inflicts
      && canInflict(move.inflicts.status, target, battle[other(side)].perks)
      && (move.inflicts.chance >= 100 || rng.int(100) < move.inflicts.chance)
    ) {
      inflict(move.inflicts.status);
    }
    if (move.drain && user.hp < user.maxHp) {
      user.hp = Math.min(user.maxHp, user.hp + Math.max(1, Math.floor(dealt * move.drain)));
      say(`${label(side)} soaked up some health.`);
    }
    if (move.recoil) {
      user.hp = Math.max(0, user.hp - Math.max(1, Math.floor(dealt * move.recoil)));
      say(`${label(side)} was hurt by the recoil.`, side);
      if (fainted(user)) say(`${label(side)} fainted.`);
    }
  }

  for (const side of ['player', 'foe'] as Side[]) {
    const m = activeOf(battle[side]);
    if (fainted(m) || defeated(battle[other(side)])) continue;
    if (m.status === 'burn' || m.status === 'poison') {
      const share = m.status === 'burn' ? 16 : 8;
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / share)));
      say(`${label(side)} is hurt by ${m.status === 'burn' ? 'its burn' : 'the poison'}.`, side);
      if (fainted(m)) {
        say(`${label(side)} fainted.`);
        continue;
      }
    }
    const { regen } = battle[side].perks;
    if (regen > 0 && m.hp < m.maxHp) {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.floor(m.maxHp * regen)));
      say(`${label(side)} sipped some miso soup.`);
    }
  }
  return steps;
}

/** Stat changes wear off when a monster comes back in. Statuses don't. */
function sendOut(team: Team, index: number) {
  team.active = index;
  activeOf(team).stages = { atk: 0, def: 0, spc: 0, res: 0, spd: 0 };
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

/** How much better one monster's best attack is than the other's, as a share of health. */
export const matchup = (a: Monster, b: Monster) => bestDamage(a, b) / b.maxHp - bestDamage(b, a) / a.maxHp;

/** A creature with the edge stays in. */
const BAD_MATCHUP = 0;
/** How much better the next one's matchup has to be, since switching gives the other side a free hit. */
const SWITCH_GAIN = 0.2;

/** Who to bring in for a creature in a bad matchup, if anyone would do much better and can take a hit first. */
export function betterMatchup(team: Team, target: Monster): number | undefined {
  const now = matchup(activeOf(team), target);
  if (now > BAD_MATCHUP) return undefined;
  let best: number | undefined;
  let gain = SWITCH_GAIN;
  team.monsters.forEach((m, i) => {
    if (i === team.active || m.hp <= 2 * bestDamage(target, m)) return;
    const better = matchup(m, target) - now;
    if (better > gain) [best, gain] = [i, better];
  });
  return best;
}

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

  const next = canFinish ? undefined : betterMatchup(team, target);
  if (next !== undefined) return { kind: 'switch', index: next };

  if (!canFinish && user.hp < user.maxHp * 0.3 && team.potions > 0) return { kind: 'potion' };

  const find = (useful: (m: Move) => unknown) => user.species.moves.findIndex((m, i) => user.pp[i] > 0 && useful(m));
  const heal = find((m) => m.heal);
  if (!canFinish && heal >= 0 && user.hp < user.maxHp * 0.5 && rng.int(2) === 0) return { kind: 'move', index: heal };

  const foe = battle[other(side)];
  const setup = find((m) => m.boost || (!m.power && m.inflicts && canInflict(m.inflicts.status, target, foe.perks)));
  // A status is worth a turn more often than a boost, because it can't be stacked.
  const odds = user.species.moves[setup]?.inflicts ? 2 : 4;
  if (!canFinish && setup >= 0 && user.hp > user.maxHp * 0.7 && rng.int(odds) === 0) return { kind: 'move', index: setup };
  const index = user.species.moves.findIndex(
    (m, i) => user.pp[i] > 0 && expectedDamage(m, user, target) === best,
  );
  return { kind: 'move', index: Math.max(0, index) };
}
