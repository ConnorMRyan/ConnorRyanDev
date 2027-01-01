/**
 * A toy version of CoffeeShop's idea: tabular Q-learners in copies of one maze, where only the exit pays.
 * Agents post their most surprising moves to a shared pool and learn from it as strongly as `openness` allows.
 */
import { mulberry32 } from './annealer.ts';

const MOVES = [[-1, 0], [0, 1], [1, 0], [0, -1]];

/** The sizes on offer, in cells per side. Odd, so walls and corridors alternate. */
export const SIZES = [5, 7, 9, 11, 13, 15, 17, 19, 21];
export const DEFAULT_SIZE = 9;
/** Steps from start to exit in the 9 by 9 maze. */
export const ROUTE = 24;

export interface Maze {
  size: number;
  walls: boolean[];
  /** Steps on the quickest route from the top-left corner to the exit, bottom right. */
  route: number;
}

const ORIGINAL = '...#......#.#.###..#...#....#####.#....#...#.##.#.###....#.#....###.#.##.....#...';

/** Carves corridors by walking at random and backtracking, so there is one route between any two cells. */
function carve(size: number, random: () => number): boolean[] {
  const walls = Array<boolean>(size * size).fill(true);
  walls[0] = false;
  const trail = [0];
  while (trail.length) {
    const at = trail[trail.length - 1];
    const open = MOVES.map(([dr, dc]) => [Math.floor(at / size) + 2 * dr, (at % size) + 2 * dc, at + dr * size + dc])
      .filter(([r, c]) => r >= 0 && c >= 0 && r < size && c < size && walls[r * size + c]);
    if (!open.length) {
      trail.pop();
      continue;
    }
    const [r, c, between] = open[(random() * open.length) | 0];
    walls[between] = walls[r * size + c] = false;
    trail.push(r * size + c);
  }
  return walls;
}

function routeLength(size: number, walls: boolean[]): number {
  const steps = Array<number>(size * size).fill(-1);
  steps[0] = 0;
  for (const queue = [0]; queue.length; ) {
    const s = queue.shift()!;
    for (let a = 0; a < 4; a++) {
      const next = move(size, walls, s, a);
      if (steps[next] >= 0) continue;
      steps[next] = steps[s] + 1;
      queue.push(next);
    }
  }
  return steps[size * size - 1];
}

const measured = (size: number, walls: boolean[]): Maze => ({ size, walls, route: routeLength(size, walls) });

/** Random mazes vary a lot, so take the one whose route best fits its size. That keeps bigger ones harder. */
function chosen(size: number): Maze {
  const wanted = (size * ROUTE) / DEFAULT_SIZE;
  const options = Array.from({ length: 40 }, (_, seed) => measured(size, carve(size, mulberry32(seed + 1))));
  return options.reduce((a, b) => (Math.abs(b.route - wanted) < Math.abs(a.route - wanted) ? b : a));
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

export const AGENTS = 8;
/**
 * Rounds get longer with the square of the route, from 120 steps at 9 by 9. Chosen by trying several rules: with
 * shorter rounds nobody ever finds the exit of a big maze, and with longer ones every agent can manage alone.
 */
const STEPS = 120;
const stepLimit = (m: Maze) => Math.round(STEPS * (m.route / ROUTE) ** 2);
const LEARNING_RATE = 0.5;
const DISCOUNT = 0.97;
const EXPLORE = 0.15;
const POOL = 64;
const LESSONS = 24;
interface Experience {
  s: number;
  a: number;
  r: number;
  next: number;
  from: number;
  surprise: number;
}

function move(size: number, walls: boolean[], s: number, a: number): number {
  const r = Math.floor(s / size) + MOVES[a][0];
  const c = (s % size) + MOVES[a][1];
  return r < 0 || c < 0 || r >= size || c >= size || walls[r * size + c] ? s : r * size + c;
}

export class Population {
  readonly maze: Maze;
  readonly q: Float64Array[];
  readonly at = new Uint16Array(AGENTS);
  /** Whether each agent found the exit in its latest finished episode. */
  solved = Array<boolean>(AGENTS).fill(false);
  /** Share of agents that reached the exit, one entry per episode. */
  history: number[] = [];
  openness: number;
  private readonly random: () => number;
  private reached = Array<boolean>(AGENTS).fill(false);
  private pool: Experience[] = [];
  private step = 0;
  private readonly goal: number;
  readonly maxSteps: number;

  constructor(openness: number, random: () => number = Math.random, size = DEFAULT_SIZE) {
    const cells = size * size;
    this.maze = maze(size);
    this.q = Array.from({ length: AGENTS }, () => new Float64Array(cells * 4));
    this.goal = cells - 1;
    this.maxSteps = stepLimit(this.maze);
    this.openness = openness;
    this.random = random;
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

  private learn(agent: number, e: Experience, rate: number): number {
    const future = e.next === this.goal ? 0 : DISCOUNT * this.best(agent, e.next);
    const error = e.r + future - this.q[agent][e.s * 4 + e.a];
    this.q[agent][e.s * 4 + e.a] += rate * error;
    return Math.abs(error);
  }

  /** Every agent takes one step. Returns true when the episode ends. */
  tick(): boolean {
    for (let n = 0; n < AGENTS; n++) {
      if (this.reached[n]) continue;
      const s = this.at[n];
      const a = this.choose(n, s);
      const next = move(this.maze.size, this.maze.walls, s, a);
      const e = { s, a, next, r: next === this.goal ? 1 : 0, from: n, surprise: 0 };
      e.surprise = this.learn(n, e, LEARNING_RATE);
      if (e.surprise > 0.01) this.pool.push(e);
      this.at[n] = next;
      this.reached[n] = next === this.goal;
    }
    if (++this.step < this.maxSteps && this.reached.includes(false)) return false;
    this.finishEpisode();
    return true;
  }

  private finishEpisode() {
    this.pool.sort((x, y) => y.surprise - x.surprise);
    this.pool.length = Math.min(this.pool.length, POOL);
    if (this.openness > 0) {
      for (let n = 0; n < AGENTS; n++) {
        for (const e of this.pool.slice(0, LESSONS)) if (e.from !== n) this.learn(n, e, LEARNING_RATE * this.openness);
      }
    }
    // Old news matters less each time around.
    for (const e of this.pool) e.surprise *= 0.8;
    this.solved = this.reached;
    this.history.push(this.reached.filter(Boolean).length / AGENTS);
    this.reached = Array<boolean>(AGENTS).fill(false);
    this.at.fill(0);
    this.step = 0;
  }

  /** The strongest value any move has in a cell, for drawing. */
  value(agent: number, s: number): number {
    return this.best(agent, s);
  }
}

/** Whether the population has solved the maze: every agent, five episodes running. */
export const mastered = (p: Population) => p.history.length >= 5 && p.history.slice(-5).every((h) => h === 1);
