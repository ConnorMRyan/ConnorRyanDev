// A run is seven battles in a row with one team, which grows between them. It exists only in the browser version.
// Everything in a Run is plain data, so it can be saved as JSON and picked up again later.
import {
  activeOf, createMonster, createTeam, defeated, fainted, matchup, TEAM_SIZE,
  type Battle, type Monster, type Perks, type Rng, type Side, type Species, type Stat, type Type,
} from './engine.ts';
import type { Cast } from './cast.ts';

/** The most creatures a team can grow to. */
export const FULL_TEAM = 4;
/** Share of full health that everyone gets back between courses. */
export const REST = 0.6;
const TEA_REFILL = 2;

const STAT_BOOST = 0.12;
const raise = (name: string, stat: Stat | 'hp', label: string) =>
  ({ name, label: (n: number) => `${label} +${Math.round(n * STAT_BOOST * 100)}%`, stat, once: false });

export const CONDIMENTS = {
  soy: raise('Soy sauce', 'atk', 'attack'),
  ponzu: raise('Ponzu', 'spc', 'special'),
  daikon: raise('Pickled radish', 'def', 'defense'),
  sesame: raise('Sesame oil', 'spd', 'speed'),
  rice: raise('Extra rice', 'hp', 'HP'),
  miso: { name: 'Miso soup', label: (n: number) => `heals ${n}/16 of full HP each turn`, stat: undefined, once: false },
  chili: { name: 'Chili oil', label: (n: number) => `super effective hits +${n * 20}%`, stat: undefined, once: false },
  lemon: { name: 'Lemon wedge', label: () => 'no burns, poison, numbness or sleep', stat: undefined, once: true },
} as const;
export type Condiment = keyof typeof CONDIMENTS;
const ALL_CONDIMENTS = Object.keys(CONDIMENTS) as Condiment[];

export const count = (list: readonly Condiment[], id: Condiment) => list.filter((c) => c === id).length;

/** Each condiment once, with how many there are. */
export const tally = (list: readonly Condiment[]) =>
  ALL_CONDIMENTS.filter((id) => list.includes(id)).map((id) => ({ id, n: count(list, id) }));

export function perksOf(list: readonly Condiment[]): Perks {
  const boosts: Perks['boosts'] = {};
  for (const { id, n } of tally(list)) {
    const { stat } = CONDIMENTS[id];
    if (stat) boosts[stat] = n * STAT_BOOST;
  }
  return { boosts, regen: count(list, 'miso') / 16, zing: count(list, 'chili') * 0.2, guard: list.includes('lemon') };
}

/** One number for how strong a creature is, so that rivals can be matched to your team. */
const strength = ({ base }: Species) => base.hp + base.atk + base.def + base.spd + (base.spc + (base.res ?? base.spc)) / 2;

interface Chef {
  name: string;
  hint: string;
  /** How many creatures and condiments the chef brings. */
  size: number;
  condiments: number;
  /** How strong the creatures are, compared with the average of your team. */
  level: number;
  /** Which creatures the chef favors. Without this, the chef studies your team and brings what beats it. */
  likes?: (s: Species) => boolean;
}

const ofType = (...types: Type[]) => (s: Species) => s.types.some((t) => types.includes(t));

export const CHEFS: readonly Chef[] = [
  { name: 'The Dishwasher', hint: 'Brings two creatures, usually water or grass.', size: 2, condiments: 0, level: 0.85, likes: ofType('water', 'grass') },
  { name: 'The Delivery Rider', hint: 'Brings two creatures and likes them fast.', size: 2, condiments: 0, level: 0.9, likes: (s) => s.base.spd >= 80 },
  { name: 'The Fermenter', hint: 'Brings two creatures and a condiment, and likes poison and bugs.', size: 2, condiments: 1, level: 0.95, likes: ofType('poison', 'bug', 'grass', 'psychic') },
  { name: 'The Grill Cook', hint: 'Brings three creatures that hit hard.', size: 3, condiments: 0, level: 1, likes: (s) => Math.max(s.base.atk, s.base.spc) >= 95 },
  { name: 'The Fishmonger', hint: 'Brings three creatures, mostly water, and a condiment.', size: 3, condiments: 1, level: 1.03, likes: ofType('water') },
  { name: 'The Food Critic', hint: 'Brings three creatures of rare types and two condiments.', size: 3, condiments: 2, level: 1.05, likes: ofType('ghost', 'psychic', 'dragon', 'ice', 'normal', 'flying', 'dark', 'steel') },
  { name: 'The Head Chef', hint: 'Studies your team, then brings four creatures to beat it.', size: 4, condiments: 1, level: 1.06 },
];
export const COURSES = CHEFS.length;

export type Reward =
  | { kind: 'condiment'; id: Condiment }
  | { kind: 'invite'; id: string }
  | { kind: 'tea' }
  | { kind: 'feast' };

export interface Run {
  /** The course being played, or up next. Counts from 0, and reaches COURSES when the run is won. */
  course: number;
  /** In battle order. Health is a share of full, so it survives a change of maximum. */
  team: { id: string; health: number }[];
  tea: number;
  condiments: Condiment[];
  rival: { team: string[]; condiments: Condiment[] };
  /** Rewards to choose from before the next course. Empty once one is taken. */
  offers: Reward[];
}

export const speciesOf = (cast: Cast, id: string): Species => cast.species.find((s) => s.id === id)!;

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function rivalFor(cast: Cast, course: number, team: readonly string[], rng: Rng): Run['rival'] {
  const chef = CHEFS[course];
  const mine = team.map((id) => speciesOf(cast, id));
  const goal = (chef.level * mine.reduce((sum, s) => sum + strength(s), 0)) / mine.length;
  const free = shuffle(cast.species.filter((s) => !team.includes(s.id)), rng);
  const closest = (list: Species[], n: number) =>
    [...list].sort((a, b) => Math.abs(strength(a) - goal) - Math.abs(strength(b) - goal)).slice(0, n);

  let lineup: Species[];
  if (chef.likes) {
    const favorites = free.filter(chef.likes);
    const others = free.filter((s) => !chef.likes!(s));
    lineup = [...shuffle(closest(favorites, chef.size * 3), rng), ...closest(others, chef.size)];
  } else {
    const monsters = mine.map((s) => createMonster(s));
    const edge = (s: Species) => monsters.reduce((sum, m) => sum + matchup(createMonster(s), m), 0);
    // Choosing from ten keeps the last battle from being the same every time.
    lineup = shuffle(closest(free, 30), rng).slice(0, 10).sort((a, b) => edge(b) - edge(a));
  }
  return { team: lineup.slice(0, chef.size).map((s) => s.id), condiments: shuffle(ALL_CONDIMENTS, rng).slice(0, chef.condiments) };
}

export function newRun(cast: Cast, team: readonly string[], rng: Rng): Run {
  return {
    course: 0,
    team: team.map((id) => ({ id, health: 1 })),
    tea: 2,
    condiments: [],
    rival: rivalFor(cast, 0, team, rng),
    offers: [],
  };
}

export function battleFor(cast: Cast, run: Run): Battle {
  const player = createTeam(run.team.map((m) => speciesOf(cast, m.id)), perksOf(run.condiments));
  player.potions = run.tea;
  player.monsters.forEach((m, i) => (m.hp = Math.max(1, Math.round(m.maxHp * run.team[i].health))));
  const foe = createTeam(run.rival.team.map((id) => speciesOf(cast, id)), perksOf(run.rival.condiments));
  return { player, foe };
}

function offersFor(run: Run, rng: Rng): Reward[] {
  const fresh = shuffle(ALL_CONDIMENTS.filter((id) => !(CONDIMENTS[id].once && run.condiments.includes(id))), rng)
    .map((id): Reward => ({ kind: 'condiment', id }));
  const guest: Reward = { kind: 'invite', id: run.rival.team[rng.int(run.rival.team.length)] };
  // A meal is only worth offering when somebody is hurt.
  const comfort: Reward = run.team.every((m) => m.health >= 1) || rng.int(2) === 0 ? { kind: 'tea' } : { kind: 'feast' };
  return [fresh[0], run.team.length < FULL_TEAM ? guest : fresh[1], comfort];
}

/** Moves on after a win: everyone rests, rewards are laid out and the next chef picks a team. */
export function winCourse(cast: Cast, run: Run, end: Battle, rng: Rng): Run {
  const team = run.team.map(({ id }, i) => {
    const m = end.player.monsters[i];
    return { id, health: Math.min(1, m.hp / m.maxHp + REST) };
  });
  const course = run.course + 1;
  const next = { ...run, course, team, tea: end.player.potions };
  if (course === COURSES) return { ...next, offers: [] };
  return { ...next, offers: offersFor(next, rng), rival: rivalFor(cast, course, team.map((m) => m.id), rng) };
}

export function takeReward(cast: Cast, run: Run, reward: Reward, rng: Rng): Run {
  const next: Run = { ...run, offers: [] };
  if (reward.kind === 'condiment') return { ...next, condiments: [...run.condiments, reward.id] };
  if (reward.kind === 'tea') return { ...next, tea: run.tea + TEA_REFILL };
  if (reward.kind === 'feast') return { ...next, team: run.team.map((m) => ({ ...m, health: 1 })) };
  // A rival that was going to bring the new recruit finds somebody else.
  const team = [...run.team, { id: reward.id, health: 1 }];
  const taken = [...team.map((m) => m.id), ...run.rival.team];
  const like = strength(speciesOf(cast, reward.id));
  const spare = shuffle(cast.species.filter((s) => !taken.includes(s.id)), rng)
    .reduce((a, b) => (Math.abs(strength(b) - like) < Math.abs(strength(a) - like) ? b : a)).id;
  return { ...next, team, rival: { ...run.rival, team: run.rival.team.map((id) => (id === reward.id ? spare : id)) } };
}

export function leadWith(run: Run, id: string): Run {
  const lead = run.team.filter((m) => m.id === id);
  return { ...run, team: [...lead, ...run.team.filter((m) => m.id !== id)] };
}

export const describeReward = (cast: Cast, run: Run, reward: Reward): { name: string; text: string } => {
  switch (reward.kind) {
    case 'condiment': {
      const { name, label } = CONDIMENTS[reward.id];
      const n = count(run.condiments, reward.id);
      return { name: n ? `More ${name.toLowerCase()}` : name, text: `Whole team, rest of the run: ${label(n + 1)}` };
    }
    case 'invite':
      return { name: `Invite ${speciesOf(cast, reward.id).name}`, text: 'Joins your team at full health' };
    case 'tea':
      return { name: 'Two cups of green tea', text: 'To drink in battle whenever you need them' };
    case 'feast':
      return { name: 'A full meal', text: 'Everyone goes back to full health' };
  }
};

type SavedMonster = Pick<Monster, 'hp' | 'stages' | 'status' | 'sleep' | 'pp'>;
/** The parts of a battle that the run doesn't already say. */
export type SavedBattle = Record<Side, { active: number; potions: number; monsters: SavedMonster[] }>;

const SIDES: readonly Side[] = ['player', 'foe'];

export function saveBattle(battle: Battle): SavedBattle {
  const side = ({ active, potions, monsters }: Battle[Side]) =>
    ({ active, potions, monsters: monsters.map(({ hp, stages, status, sleep, pp }) => ({ hp, stages, status, sleep, pp })) });
  return { player: side(battle.player), foe: side(battle.foe) };
}

const STATUSES = ['burn', 'poison', 'numb', 'sleep'];
const between = (n: unknown, low: number, high: number) => Number.isInteger(n) && (n as number) >= low && (n as number) <= high;

/** Picks a run's battle up where it was left, or returns nothing if the save doesn't fit the run. */
export function restoreBattle(cast: Cast, run: Run, saved: SavedBattle): Battle | undefined {
  const battle = battleFor(cast, run);
  for (const side of SIDES) {
    const team = battle[side];
    const { active, potions, monsters } = saved[side];
    if (!between(active, 0, team.monsters.length - 1) || !between(potions, 0, 999) || monsters.length !== team.monsters.length) return undefined;
    for (const [i, m] of team.monsters.entries()) {
      const { hp, stages, status, sleep, pp } = monsters[i];
      const sound = between(hp, 0, m.maxHp) && between(sleep, 0, 9)
        && (status === undefined || STATUSES.includes(status))
        && pp.length === m.pp.length && pp.every((left, k) => between(left, 0, m.pp[k]))
        && Object.keys(m.stages).every((name) => between(stages[name as Stat], -6, 6));
      if (!sound) return undefined;
      Object.assign(m, { hp, stages: { ...stages }, status, sleep, pp: [...pp] });
    }
    team.active = active;
    team.potions = potions;
    if (defeated(team)) return undefined;
  }
  return fainted(activeOf(battle.foe)) ? undefined : battle;
}

/** What is kept in the browser between visits. */
export interface Save {
  run?: Run;
  /** The run's battle, if one is under way. */
  battle?: SavedBattle;
  /** The most courses cleared in one run. */
  best: number;
  /** Creatures that have been on a winning team. */
  finished: string[];
}
export const EMPTY_SAVE: Save = { best: 0, finished: [] };

function readable(read: () => unknown): boolean {
  try {
    return read() !== undefined;
  } catch {
    return false;
  }
}

/** Reads a save, dropping anything that this version of the game can't use. */
export function parseSave(cast: Cast, text: string | null): Save {
  try {
    const raw = JSON.parse(text ?? '') as Partial<Save>;
    const known = (id: unknown): id is string => cast.species.some((s) => s.id === id);
    const spices = (list: unknown[]) => list.every((id) => typeof id === 'string' && Object.hasOwn(CONDIMENTS, id));
    const offer = (o: Reward) =>
      o.kind === 'tea' || o.kind === 'feast' || (o.kind === 'invite' ? known(o.id) : o.kind === 'condiment' && spices([o.id]));
    const r = raw.run;
    const sound = r
      && Number.isInteger(r.course) && r.course >= 0 && r.course < COURSES
      && r.team.length >= TEAM_SIZE && r.team.length <= FULL_TEAM
      && r.team.every((m) => known(m.id) && m.health > 0 && m.health <= 1)
      && Number.isInteger(r.tea) && r.tea >= 0
      && spices(r.condiments) && spices(r.rival.condiments)
      && r.rival.team.length > 0 && r.rival.team.every(known)
      && r.offers.every(offer);
    const battle = sound && raw.battle && readable(() => restoreBattle(cast, r, raw.battle!)) ? { battle: raw.battle } : {};
    return {
      run: sound ? r : undefined,
      ...battle,
      best: Number.isInteger(raw.best) ? Math.min(COURSES, Math.max(0, raw.best!)) : 0,
      finished: Array.isArray(raw.finished) ? raw.finished.filter(known) : [],
    };
  } catch {
    return EMPTY_SAVE;
  }
}
