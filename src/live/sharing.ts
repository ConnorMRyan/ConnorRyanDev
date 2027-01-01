/**
 * A toy version of CoffeeShop's idea: tabular Q-learners in copies of one maze, where only the exit pays.
 * Agents post their most surprising moves to a shared pool and learn from it as strongly as `openness` allows.
 */
import { mulberry32 } from './annealer.ts';
import { EarnedTrust } from './trust.ts';

const MOVES = [[-1, 0], [0, 1], [1, 0], [0, -1]];

/** The sizes on offer, in cells per side. Odd, so walls and corridors alternate. */
export const SIZES = [5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31];
export const DEFAULT_SIZE = 9;
/** Steps from start to exit in the 9 by 9 maze. */
export const ROUTE = 24;

export interface Maze {
  size: number;
  walls: boolean[];
  /** Steps on the quickest route from the top-left corner to the exit, bottom right. */
  route: number;
  /** One cell on each of the two routes. Even-numbered agents find the first one deadly, odd-numbered the second. */
  traps: number[];
}

const ORIGINAL = '...#......#.#.###..#...#....#####.#....#...#.##.#.###....#.#....###.#.##.....#...';

/** Carves corridors by walking at random and backtracking, so there is one route between any two cells. */
export function carve(size: number, random: () => number, branching = 0): boolean[] {
  const walls = Array<boolean>(size * size).fill(true);
  walls[0] = false;
  const trail = [0];
  while (trail.length) {
    const pick = branching && random() < branching ? (random() * trail.length) | 0 : trail.length - 1;
    const at = trail[pick];
    const open = MOVES.map(([dr, dc]) => [Math.floor(at / size) + 2 * dr, (at % size) + 2 * dc, at + dr * size + dc])
      .filter(([r, c]) => r >= 0 && c >= 0 && r < size && c < size && walls[r * size + c]);
    if (!open.length) {
      trail.splice(pick, 1);
      continue;
    }
    const [r, c, between] = open[(random() * open.length) | 0];
    walls[between] = walls[r * size + c] = false;
    trail.push(r * size + c);
  }
  return walls;
}

/** Steps from one cell to every other, or -1 where there's no way. */
function distances(size: number, walls: boolean[], from: number): number[] {
  const steps = Array<number>(size * size).fill(-1);
  steps[from] = 0;
  for (const queue = [from]; queue.length; ) {
    const s = queue.shift()!;
    for (let a = 0; a < 4; a++) {
      const next = move(size, walls, s, a);
      if (steps[next] >= 0) continue;
      steps[next] = steps[s] + 1;
      queue.push(next);
    }
  }
  return steps;
}

const routeLength = (size: number, walls: boolean[]) => distances(size, walls, 0)[size * size - 1];

const measured = (size: number, walls: boolean[]): Maze => ({ size, walls, route: routeLength(size, walls), traps: [] });

/** Random mazes vary a lot, so take the one whose route best fits its size. That keeps bigger ones harder. */
function closest(size: number, options: Maze[]): Maze {
  const wanted = (size * ROUTE) / DEFAULT_SIZE;
  return options.reduce((a, b) => (Math.abs(b.route - wanted) < Math.abs(a.route - wanted) ? b : a));
}

/** Good fits are rare among the biggest mazes, so these seeds were searched for ahead of time. */
const FOUND: Record<number, number> = { 23: 134, 25: 57, 27: 520, 29: 117, 31: 508 };

function chosen(size: number): Maze {
  if (size in FOUND) return measured(size, carve(size, mulberry32(FOUND[size])));
  const options = Array.from({ length: 40 }, (_, seed) => measured(size, carve(size, mulberry32(seed + 1))));
  return closest(size, options);
}

const made = new Map<number, Maze>();

/** The same maze every time for a given size. */
export function maze(size: number): Maze {
  let m = made.get(size);
  if (!m) {
    m = size === DEFAULT_SIZE ? measured(size, Array.from(ORIGINAL, (c) => c === '#')) : chosen(size);
    made.set(size, m);
  }
  return m;
}

/** Mazes with two equally long routes, found by search: a seed, one extra opening, and a trap on each route. */
const FORKED: Record<number, { seed: number; opening: number; traps: number[] }> = {
  7: { seed: 34, opening: 45, traps: [20, 28] },
  9: { seed: 8, opening: 45, traps: [6, 58] },
  11: { seed: 42, opening: 47, traps: [29, 113] },
  13: { seed: 52, opening: 143, traps: [34, 130] },
  15: { seed: 52, opening: 45, traps: [68, 152] },
  17: { seed: 22, opening: 145, traps: [84, 212] },
  19: { seed: 21, opening: 299, traps: [181, 349] },
  21: { seed: 52, opening: 335, traps: [132, 260] },
  23: { seed: 243, opening: 47, traps: [43, 509] },
  25: { seed: 330, opening: 287, traps: [417, 435] },
  27: { seed: 327, opening: 475, traps: [211, 601] },
  29: { seed: 372, opening: 471, traps: [19, 445] },
  31: { seed: 375, opening: 433, traps: [295, 751] },
};
export const TRAP_SIZES = SIZES.filter((size) => size in FORKED);

const forked = new Map<number, Maze>();

/** A maze where the route that works for half the agents fails for the other half. */
export function trapMaze(size: number): Maze {
  let m = forked.get(size);
  if (!m) {
    const { seed, opening, traps } = FORKED[size];
    const walls = carve(size, mulberry32(seed), 0.1);
    walls[opening] = false;
    m = { ...measured(size, walls), traps };
    forked.set(size, m);
  }
  return m;
}

/** A maze someone drew. Its route is -1 if the walls shut off the exit. */
export const drawn = (size: number, walls: boolean[]): Maze => measured(size, walls);

/** A new random maze about as hard as the usual one for its size. */
export function randomMaze(size: number, random: () => number = Math.random): Maze {
  return closest(size, Array.from({ length: 20 }, () => measured(size, carve(size, random, 0.1))));
}

export const AGENTS = 8;
/**
 * Rounds get longer with the square of the route, from 120 steps at 9 by 9. Chosen by trying several rules: with
 * shorter rounds nobody ever finds the exit of a big maze, and with longer ones every agent can manage alone.
 */
const STEPS = 120;
/** Traps cut rounds short, so those mazes allow longer ones. */
const TRAP_PATIENCE = 1.7;
/** The biggest mazes have so many dead ends that even sharing agents need longer. */
const HUGE_PATIENCE = 1.5;
const stepLimit = (m: Maze) =>
  Math.round(STEPS * (m.route / ROUTE) ** 2 * (m.traps.length ? TRAP_PATIENCE : 1) * (m.size > 21 ? HUGE_PATIENCE : 1));
/**
 * Drawn mazes can be wide open, where a short route is still hard to find, or wind so much that rounds would drag on.
 * Random ones are less carefully picked than the usual ones, so the limit also grows a little with size.
 */
const drawnStepLimit = (m: Maze) => {
  const byRoute = STEPS * (m.route / ROUTE) ** 2 * (1 + Math.max(0, m.size - DEFAULT_SIZE) / 22);
  return Math.round(Math.min(Math.max(byRoute, 1.5 * m.size ** 2), 6000));
};
const LEARNING_RATE = 0.5;
const DISCOUNT = 0.97;
const EXPLORE = 0.15;
const POOL = 64;
const LESSONS = 24;
/** The last agent is the liar, when there is one. */
export const LIAR = AGENTS - 1;
interface Experience {
  s: number;
  a: number;
  r: number;
  next: number;
  last: boolean;
  from: number;
  surprise: number;
}

function move(size: number, walls: boolean[], s: number, a: number): number {
  const r = Math.floor(s / size) + MOVES[a][0];
  const c = (s % size) + MOVES[a][1];
  return r < 0 || c < 0 || r >= size || c >= size || walls[r * size + c] ? s : r * size + c;
}

/** Every move that leads no closer to the exit, dressed up as one that reached it. */
function badMoves({ size, walls }: Maze): Experience[] {
  const left = distances(size, walls, size * size - 1);
  return left.flatMap((d, s) => (d <= 0 ? [] : [0, 1, 2, 3]
    .filter((a) => left[move(size, walls, s, a)] >= d)
    .map((a) => ({ s, a, r: 1, next: s, last: true, from: LIAR, surprise: 1 }))));
}

/** An adaptive agent halves its openness when it walks into a trap it expected to be a good move... */
const LET_DOWN = 0.1;
const CUT = 0.5;
const LEAST_OPEN = 0.02;
/** ...and opens up a little each round while it fails more often than it succeeds. */
const REOPEN = 0.01;
/** How much more a picky agent values advice that matches its own latest way out. */
const WORKED = 4;

interface Options {
  size?: number;
  traps?: boolean;
  /** Each agent sets its own openness, starting fully open. */
  adaptive?: boolean;
  /** Each agent puts advice that matches its latest way out first, and ignores advice to make a move that ever trapped it. */
  picky?: boolean;
  /** From this round on, the last agent claims it always gets out, and shares bad moves as if each one led to the exit. */
  liarFrom?: number;
  /** Agents copy one teacher at a time, and only trust those that copying has paid off with. */
  trust?: boolean;
  /** A drawn maze to use in place of the usual one for the size. */
  custom?: Maze;
}

export class Population {
  readonly maze: Maze;
  readonly q: Float64Array[];
  readonly at = new Uint16Array(AGENTS);
  /** Whether each agent found the exit in its latest finished episode. */
  solved = Array<boolean>(AGENTS).fill(false);
  /** Share of agents that reached the exit, one entry per episode. */
  history: number[] = [];
  /** One per agent. They only differ when adaptive. */
  readonly open: number[];
  private readonly adaptive: boolean;
  private readonly success = Array<number>(AGENTS).fill(0);
  private letDown = Array<boolean>(AGENTS).fill(false);
  private out = Array<boolean>(AGENTS).fill(false);
  private readonly picky: boolean;
  /** For each picky agent, its moves this round, those of its latest round that reached the exit, and those that trapped it. */
  private readonly tried = Array.from({ length: AGENTS }, () => new Set<number>());
  private readonly worked = Array.from({ length: AGENTS }, () => new Set<number>());
  private readonly deadly = Array.from({ length: AGENTS }, () => new Set<number>());
  private readonly random: () => number;
  private reached = Array<boolean>(AGENTS).fill(false);
  private pool: Experience[] = [];
  private readonly liarFrom: number;
  /** With a liar, only the other agents count toward the score. */
  readonly honest: number;
  /** Decides who each agent copies, if trust has to be earned. */
  private readonly earned: EarnedTrust | null;
  private readonly lies: Experience[] = [];
  private step = 0;
  private readonly goal: number;
  readonly maxSteps: number;

  constructor(openness: number, random: () => number = Math.random, options: Options = {}) {
    const { traps = false, adaptive = false, picky = false, liarFrom = Infinity, trust = false, custom } = options;
    const size = custom?.size ?? options.size ?? DEFAULT_SIZE;
    const cells = size * size;
    this.maze = custom ?? (traps ? trapMaze(size) : maze(size));
    this.q = Array.from({ length: AGENTS }, () => new Float64Array(cells * 4));
    this.goal = cells - 1;
    this.maxSteps = custom ? drawnStepLimit(custom) : stepLimit(this.maze);
    this.adaptive = adaptive;
    this.picky = picky;
    this.open = Array<number>(AGENTS).fill(adaptive ? 1 : openness);
    this.random = random;
    this.liarFrom = liarFrom;
    this.honest = liarFrom < Infinity ? LIAR : AGENTS;
    this.earned = trust ? new EarnedTrust(AGENTS, random) : null;
    if (liarFrom < Infinity) this.lies = badMoves(this.maze);
  }

  /** Average openness across the agents. Setting it applies to all of them. */
  get openness(): number {
    return this.open.reduce((a, b) => a + b) / AGENTS;
  }
  set openness(value: number) {
    if (!this.adaptive) this.open.fill(value);
  }

  /** Whether the liar has started lying. */
  get lying(): boolean {
    return this.history.length >= this.liarFrom;
  }

  private best(agent: number, s: number): number {
    const q = this.q[agent];
    return Math.max(q[s * 4], q[s * 4 + 1], q[s * 4 + 2], q[s * 4 + 3]);
  }

  /** Epsilon-greedy, with ties broken at random so an untrained agent wanders. */
  private choose(agent: number, s: number): number {
    if (this.random() < EXPLORE) return (this.random() * 4) | 0;
    const q = this.q[agent];
    const best = this.best(agent, s);
    let pick = 0;
    let ties = 0;
    for (let a = 0; a < 4; a++) if (q[s * 4 + a] === best && this.random() < 1 / ++ties) pick = a;
    return pick;
  }

  /** Returns how wrong the agent was: negative when things went worse than it expected. */
  private learn(agent: number, e: Experience, rate: number): number {
    const future = e.last ? 0 : DISCOUNT * this.best(agent, e.next);
    const error = e.r + future - this.q[agent][e.s * 4 + e.a];
    this.q[agent][e.s * 4 + e.a] += rate * error;
    return error;
  }

  /** Every agent takes one step. Returns true when the episode ends. */
  tick(): boolean {
    for (let n = 0; n < AGENTS; n++) {
      if (this.out[n]) continue;
      const s = this.at[n];
      if (n === LIAR && this.lying) {
        // The liar only wanders. What it shares doesn't depend on what it does.
        this.at[n] = move(this.maze.size, this.maze.walls, s, (this.random() * 4) | 0);
        continue;
      }
      const a = this.choose(n, s);
      const next = move(this.maze.size, this.maze.walls, s, a);
      const won = next === this.goal;
      const trapped = next === this.trap(n);
      const e = { s, a, next, last: won || trapped, r: won ? 1 : 0, from: n, surprise: 0 };
      const error = this.learn(n, e, LEARNING_RATE);
      e.surprise = Math.abs(error);
      if (trapped && error < -LET_DOWN) this.letDown[n] = true;
      if (e.surprise > 0.01) this.pool.push(e);
      if (this.picky) {
        this.tried[n].add(s * 4 + a);
        if (trapped) this.deadly[n].add(s * 4 + a);
      }
      this.at[n] = next;
      this.reached[n] = won;
      this.out[n] = e.last;
    }
    if (++this.step < this.maxSteps && this.out.slice(0, this.honest).includes(false)) return false;
    this.finishEpisode();
    return true;
  }

  private finishEpisode() {
    const taking = this.lying ? this.honest : AGENTS;
    for (let i = 0; i < LESSONS && this.lying; i++) this.pool.push({ ...this.lies[(this.random() * this.lies.length) | 0] });
    this.pool.sort((x, y) => y.surprise - x.surprise);
    if (this.earned) this.success.forEach((s, n) => (this.success[n] = n < taking ? s + 0.1 * (+this.reached[n] - s) : 1));
    else this.pool.length = Math.min(this.pool.length, POOL);
    const claims = this.success.slice();
    for (let n = 0; n < taking; n++) {
      if (this.adaptive) this.adapt(n);
      if (this.picky) {
        if (this.reached[n]) [this.worked[n], this.tried[n]] = [this.tried[n], this.worked[n]];
        this.tried[n].clear();
      }
      if (!this.open[n]) continue;
      const teacher = this.earned?.teacher(n, claims);
      const from = teacher !== undefined ? this.pool.filter((e) => e.from === teacher) : this.picky ? this.favored(n) : this.pool;
      for (const e of from.slice(0, LESSONS)) if (e.from !== n) this.learn(n, e, LEARNING_RATE * this.open[n]);
    }
    // Each agent keeps its own best finds on offer when trust decides who to copy.
    if (this.earned) {
      const kept = Array<number>(AGENTS).fill(0);
      this.pool = this.pool.filter((e) => kept[e.from]++ < POOL);
    }
    // Old news matters less each time around.
    for (const e of this.pool) e.surprise *= 0.8;
    this.solved = this.reached;
    this.history.push(this.reached.slice(0, this.honest).filter(Boolean).length / this.honest);
    this.reached = Array<boolean>(AGENTS).fill(false);
    this.out = Array<boolean>(AGENTS).fill(false);
    this.letDown = Array<boolean>(AGENTS).fill(false);
    this.at.fill(0);
    this.step = 0;
  }

  /** The pool as a picky agent ranks it: moves from its latest way out first, and none that ever trapped it. */
  private favored(n: number): Experience[] {
    const weight = (e: Experience) => e.surprise * (this.worked[n].has(e.s * 4 + e.a) ? WORKED : 1);
    return this.pool.filter((e) => !this.deadly[n].has(e.s * 4 + e.a)).sort((x, y) => weight(y) - weight(x));
  }

  private adapt(n: number) {
    this.success[n] += 0.1 * (+this.reached[n] - this.success[n]);
    if (this.letDown[n]) this.open[n] = Math.max(LEAST_OPEN, this.open[n] * CUT);
    else if (this.success[n] < 0.5) this.open[n] = Math.min(1, this.open[n] + REOPEN);
  }

  /** The cell that ends the round for this agent, or -1. */
  trap(agent: number): number {
    return this.maze.traps.length ? this.maze.traps[agent % 2] : -1;
  }

  /** The strongest value any move has in a cell, for drawing. */
  value(agent: number, s: number): number {
    return this.best(agent, s);
  }
}

/** Whether the population has solved the maze: every agent, five episodes running. */
export const mastered = (p: Population) => p.history.length >= 5 && p.history.slice(-5).every((h) => h === 1);
