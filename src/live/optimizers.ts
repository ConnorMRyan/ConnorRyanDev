export type Point = [number, number];
export type Objective = (x: number, y: number) => number;

export interface Landscape {
  id: string;
  name: string;
  /** Lowest and highest value drawn on both axes. */
  range: [number, number];
  minimum: number;
  f: Objective;
  blurb: string;
}

const TAU = Math.PI * 2;

/** Two-dimensional versions of functions from ProjectNadir. */
export const LANDSCAPES: readonly Landscape[] = [
  {
    id: 'ackley', name: 'Ackley', range: [-4, 4], minimum: 0,
    f: (x, y) => -20 * Math.exp(-0.2 * Math.sqrt((x * x + y * y) / 2)) - Math.exp((Math.cos(TAU * x) + Math.cos(TAU * y)) / 2) + 20 + Math.E,
    blurb: 'One deep hole surrounded by a field of dimples. An optimizer that only moves downhill gets stuck early.',
  },
  {
    id: 'rastrigin', name: 'Rastrigin', range: [-3, 3], minimum: 0,
    f: (x, y) => 20 + x * x - 10 * Math.cos(TAU * x) + y * y - 10 * Math.cos(TAU * y),
    blurb: 'A shallow bowl covered in bumps like an egg carton, with dozens of places to get stuck.',
  },
  {
    id: 'styblinski', name: 'Styblinski–Tang', range: [-5, 5], minimum: -78.33233,
    f: (x, y) => 0.5 * (x ** 4 - 16 * x * x + 5 * x + y ** 4 - 16 * y * y + 5 * y),
    blurb: 'Four valleys, but only one is the deepest. Where an optimizer starts makes a big difference.',
  },
  {
    id: 'rosenbrock', name: 'Rosenbrock', range: [-2, 2], minimum: 0,
    f: (x, y) => 100 * (y - x * x) ** 2 + (1 - x) ** 2,
    blurb: 'A long, curved valley that’s easy to find but slow to follow to its lowest point.',
  },
  {
    id: 'dropwave', name: 'Drop-Wave', range: [-2.5, 2.5], minimum: -1,
    f: (x, y) => -(1 + Math.cos(12 * Math.sqrt(x * x + y * y))) / (0.5 * (x * x + y * y) + 2),
    blurb: 'Ripples spreading out like those from a stone dropped in a pond. An optimizer can get trapped in any ring.',
  },
];

/** A running optimizer. Each step reports where it is now and how many evaluations the step used. */
export type Racer = Generator<{ at: Point; cost: number }, void>;

interface Setup {
  f: Objective;
  start: Point;
  /** Width of the drawn area, used to scale step sizes to the landscape. */
  width: number;
  random: () => number;
}

function gradient(f: Objective, [x, y]: Point): Point {
  const h = 1e-5;
  return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)];
}

function gauss(random: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(TAU * random());
}

/** ProjectNadir's GD: fixed-length downhill steps plus momentum. */
function* descent({ f, start, width }: Setup): Racer {
  let at = start;
  let before = start;
  let rate = width * 0.0016;
  for (;;) {
    const g = gradient(f, at);
    const size = Math.hypot(...g);
    if (size < 1e-3 * width) rate *= 0.95;
    const next = [0, 1].map((k) => at[k] - (rate * g[k]) / (size + 1e-10) + 0.9 * (at[k] - before[k])) as Point;
    before = at;
    at = next;
    // A shrinking step stands in for the annealing schedule once the path starts to rattle.
    rate *= 0.997;
    yield { at, cost: 1 };
  }
}

function* adam({ f, start, width }: Setup): Racer {
  const rate = width * 0.008;
  const at: Point = [...start];
  const m = [0, 0];
  const v = [0, 0];
  for (let t = 1; ; t++) {
    const g = gradient(f, at);
    for (const k of [0, 1]) {
      m[k] = 0.9 * m[k] + 0.1 * g[k];
      v[k] = 0.999 * v[k] + 0.001 * g[k] ** 2;
      at[k] -= (rate * (m[k] / (1 - 0.9 ** t))) / (Math.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8);
    }
    yield { at: [...at], cost: 1 };
  }
}

function* nelderMead({ f, start, width }: Setup): Racer {
  const value = (p: Point) => f(...p);
  const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const side = width * 0.05;
  const points: Point[] = [start, [start[0] + side, start[1]], [start[0], start[1] + side]];
  let simplex = points.map((p) => ({ p, v: value(p) }));
  let cost = 3;
  for (;;) {
    simplex.sort((a, b) => a.v - b.v);
    yield { at: simplex[0].p, cost };
    const [best, mid, worst] = simplex;
    const centre = mix(best.p, mid.p, 0.5);
    const attempt = (t: number) => {
      const p = mix(centre, worst.p, t);
      return { p, v: value(p) };
    };
    const reflected = attempt(-1);
    cost = 1;
    if (reflected.v < best.v) {
      const expanded = attempt(-2);
      cost = 2;
      simplex[2] = expanded.v < reflected.v ? expanded : reflected;
    } else if (reflected.v < mid.v) {
      simplex[2] = reflected;
    } else {
      const contracted = attempt(reflected.v < worst.v ? -0.5 : 0.5);
      cost = 2;
      if (contracted.v < Math.min(reflected.v, worst.v)) {
        simplex[2] = contracted;
      } else {
        simplex = simplex.map((s, i) => {
          if (i === 0) return s;
          const p = mix(best.p, s.p, 0.5);
          return { p, v: value(p) };
        });
        cost = 4;
      }
    }
  }
}

/** ProjectNadir's SmarterAdaptive: probe several directions, always including downhill, and take the best. */
function* adaptive({ f, start, width, random }: Setup): Racer {
  let at = start;
  let before = start;
  let step = width * 0.005;
  for (;;) {
    const g = gradient(f, at);
    const size = Math.hypot(...g);
    if (size < 0.01) step *= 0.95;
    const count = Math.round(20 - 15 * Math.min(1, size / 5));
    const drift: Point = [at[0] - before[0], at[1] - before[1]];
    const speed = Math.hypot(...drift);
    const dirs: Point[] = [];
    if (size > 1e-8) dirs.push([-g[0] / size, -g[1] / size]);
    if (speed > 1e-8) dirs.push([drift[0] / speed, drift[1] / speed]);
    while (dirs.length < count) {
      const a = random() * TAU;
      dirs.push([Math.cos(a), Math.sin(a)]);
    }
    let best = dirs[0];
    let low = Infinity;
    for (const d of dirs) {
      const v = f(at[0] + step * d[0], at[1] + step * d[1]);
      if (v < low) [low, best] = [v, d];
    }
    const next: Point = [at[0] + step * best[0] + 0.9 * drift[0], at[1] + step * best[1] + 0.9 * drift[1]];
    before = at;
    at = next;
    yield { at, cost: count + 1 };
  }
}

/** ProjectNadir's own CMA-ES, reduced to two dimensions: sample a cloud, then reshape it around the winners. */
function* cmaEs({ f, start, width, random }: Setup): Racer {
  const lambda = 6;
  const mu = 3;
  const raw = [1, 2, 3].map((i) => Math.log(mu + 0.5) - Math.log(i));
  const total = raw.reduce((a, b) => a + b);
  const w = raw.map((x) => x / total);
  const eff = 1 / w.reduce((a, b) => a + b * b, 0);
  const cc = (4 + eff / 2) / (6 + eff);
  const cs = (eff + 2) / (7 + eff);
  const c1 = 2 / (3.3 ** 2 + eff);
  const cmu = Math.min(1 - c1, (2 * (eff - 2 + 1 / eff)) / (16 + eff));
  const damp = 1 + 2 * Math.max(0, Math.sqrt((eff - 1) / 3) - 1) + cs;
  let mean = start;
  let sigma = width * 0.1;
  let [a, b, c] = [1, 0, 1];
  let ps: Point = [0, 0];
  let pc: Point = [0, 0];
  for (let gen = 1; ; gen++) {
    // Eigen-decomposition of the 2 by 2 covariance matrix [[a, b], [b, c]].
    const mid = (a + c) / 2;
    const gap = Math.hypot((a - c) / 2, b);
    const [s1, s2] = [Math.sqrt(Math.max(mid + gap, 1e-10)), Math.sqrt(Math.max(mid - gap, 1e-10))];
    const angle = 0.5 * Math.atan2(2 * b, a - c);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const cloud = Array.from({ length: lambda }, () => {
      const [u, v] = [s1 * gauss(random), s2 * gauss(random)];
      const y: Point = [cos * u - sin * v, sin * u + cos * v];
      return { y, v: f(mean[0] + sigma * y[0], mean[1] + sigma * y[1]) };
    }).sort((p, q) => p.v - q.v);
    const yw = [0, 1].map((k) => w.reduce((t, wi, i) => t + wi * cloud[i].y[k], 0)) as Point;
    mean = [mean[0] + sigma * yw[0], mean[1] + sigma * yw[1]];

    const along = (cos * yw[0] + sin * yw[1]) / s1;
    const across = (cos * yw[1] - sin * yw[0]) / s2;
    const white = [cos * along - sin * across, sin * along + cos * across];
    ps = ps.map((p, k) => (1 - cs) * p + Math.sqrt(cs * (2 - cs) * eff) * white[k]) as Point;
    const length = Math.hypot(...ps);
    const h = length / Math.sqrt(1 - (1 - cs) ** (2 * gen)) / 2 < 1.4 + 2 / 3 ? 1 : 0;
    pc = pc.map((p, k) => (1 - cc) * p + h * Math.sqrt(cc * (2 - cc) * eff) * yw[k]) as Point;
    const keep = 1 - c1 - cmu + c1 * (1 - h) * cc * (2 - cc);
    const rank = (i: 0 | 1, j: 0 | 1) => w.reduce((t, wi, n) => t + wi * cloud[n].y[i] * cloud[n].y[j], 0);
    a = keep * a + c1 * pc[0] ** 2 + cmu * rank(0, 0);
    b = keep * b + c1 * pc[0] * pc[1] + cmu * rank(0, 1);
    c = keep * c + c1 * pc[1] ** 2 + cmu * rank(1, 1);
    sigma = Math.min(sigma * Math.exp((cs / damp) * (length / Math.SQRT2 - 1)), width);
    yield { at: mean, cost: lambda };
  }
}

export const RACERS = [
  { id: 'gd', name: 'Gradient descent', color: '#f2583e', start: descent },
  { id: 'adam', name: 'Adam', color: '#ff9fd0', start: adam },
  { id: 'nm', name: 'Nelder–Mead', color: '#ffffff', start: nelderMead },
  { id: 'adaptive', name: 'SmarterAdaptive', color: '#5fe0b7', start: adaptive },
  { id: 'cma', name: 'CMA-ES', color: '#ffc93c', start: cmaEs },
] as const;

export const BUDGET = 900;

export interface Runner {
  id: string;
  name: string;
  color: string;
  path: Point[];
  used: number;
  error: number;
}

/** Runs every optimizer from one start point, keeping them level on function evaluations. */
export class Race {
  readonly runners: Runner[];
  used = 0;
  private readonly gens: Racer[];
  private readonly land: Landscape;

  constructor(land: Landscape, start: Point, random: () => number = Math.random) {
    this.land = land;
    const setup: Setup = { f: land.f, start, width: land.range[1] - land.range[0], random };
    this.gens = RACERS.map((r) => r.start(setup));
    this.runners = RACERS.map(({ id, name, color }) => ({
      id, name, color, path: [start], used: 0, error: land.f(...start) - land.minimum,
    }));
  }

  get done() {
    return this.used >= BUDGET;
  }

  advance(evaluations: number) {
    this.used = Math.min(BUDGET, this.used + evaluations);
    this.runners.forEach((r, i) => {
      while (r.used < this.used) {
        const { at, cost } = this.gens[i].next().value!;
        r.used += cost;
        r.path.push(at);
        r.error = this.land.f(...at) - this.land.minimum;
      }
    });
  }
}
