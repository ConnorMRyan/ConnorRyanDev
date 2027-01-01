/**
 * A toy version of CoffeeShop's idea: tabular Q-learners in copies of one maze, where only the exit pays.
 * Agents post their most surprising moves to a shared pool and learn from it as strongly as `openness` allows.
 */
export const MAZE = [
  'S..#.....',
  '.#.#.###.',
  '.#...#...',
  '.#####.#.',
  '...#...#.',
  '##.#.###.',
  '...#.#...',
  '.###.#.##',
  '.....#..G',
];
export const MAZE_SIZE = MAZE.length;
export const AGENTS = 8;
const STATES = MAZE_SIZE * MAZE_SIZE;
const GOAL = STATES - 1;
const MAX_STEPS = 120;
const LEARNING_RATE = 0.5;
const DISCOUNT = 0.97;
const EXPLORE = 0.15;
const POOL = 64;
const LESSONS = 24;
const MOVES = [[-1, 0], [0, 1], [1, 0], [0, -1]];

interface Experience {
  s: number;
  a: number;
  r: number;
  next: number;
  from: number;
  surprise: number;
}

const isWall = (r: number, c: number) => MAZE[r]?.[c] === undefined || MAZE[r][c] === '#';

function move(s: number, a: number): number {
  const r = Math.floor(s / MAZE_SIZE) + MOVES[a][0];
  const c = (s % MAZE_SIZE) + MOVES[a][1];
  return isWall(r, c) ? s : r * MAZE_SIZE + c;
}

export class Population {
  readonly q = Array.from({ length: AGENTS }, () => new Float64Array(STATES * 4));
  readonly at = new Uint8Array(AGENTS);
  /** Whether each agent found the exit in its latest finished episode. */
  solved = Array<boolean>(AGENTS).fill(false);
  /** Share of agents that reached the exit, one entry per episode. */
  history: number[] = [];
  openness: number;
  private readonly random: () => number;
  private reached = Array<boolean>(AGENTS).fill(false);
  private pool: Experience[] = [];
  private step = 0;

  constructor(openness: number, random: () => number = Math.random) {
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
    const future = e.next === GOAL ? 0 : DISCOUNT * this.best(agent, e.next);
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
      const next = move(s, a);
      const e = { s, a, next, r: next === GOAL ? 1 : 0, from: n, surprise: 0 };
      e.surprise = this.learn(n, e, LEARNING_RATE);
      if (e.surprise > 0.01) this.pool.push(e);
      this.at[n] = next;
      this.reached[n] = next === GOAL;
    }
    if (++this.step < MAX_STEPS && this.reached.includes(false)) return false;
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
