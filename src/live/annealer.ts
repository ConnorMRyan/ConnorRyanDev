import { DISTRICTS, SIZE } from '../redistricting.ts';

const CELLS = SIZE * SIZE;
const IDEAL = CELLS / DISTRICTS;
/** How far a district may drift from equal population, as a share of the average. */
export const POPULATION_TOLERANCE = 0.05;
/** Lead, in voters, that counts as a safe win. */
const SAFE_LEAD = 5;
const START_TEMP = 2.5;
const END_TEMP = 0.12;

const NEIGHBOURS: readonly number[][] = Array.from({ length: CELLS }, (_, i) => {
  const c = i % SIZE;
  const out: number[] = [];
  if (i >= SIZE) out.push(i - SIZE);
  if (i < CELLS - SIZE) out.push(i + SIZE);
  if (c > 0) out.push(i - 1);
  if (c < SIZE - 1) out.push(i + 1);
  return out;
});

/** Small seedable generator, so a search can be replayed in tests. */
export function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulated annealing over district maps, one border cell at a time.
 *
 * The Python simulator scores a map by counting wins. Most single moves don't change a win, so this version
 * also scores how close each district is to flipping. That gives the search a slope to follow.
 */
export class Annealer {
  readonly map: Uint8Array;
  /** Blue voters minus red voters, per district. */
  readonly lead = new Int16Array(DISTRICTS);
  readonly size = new Int16Array(DISTRICTS);
  target = DISTRICTS / 2;
  private readonly blue: Uint8Array;
  private readonly random: () => number;
  private readonly seen = new Uint32Array(CELLS);
  private readonly stack = new Uint16Array(CELLS);
  private readonly sorted = new Int16Array(DISTRICTS);
  private stamp = 0;
  private temp = END_TEMP;
  private cooling = 1;
  private seats: number;

  constructor(voters: string, map: string, random: () => number = Math.random) {
    this.random = random;
    this.blue = Uint8Array.from(voters, (v) => (v === '0' ? 1 : 0));
    this.map = Uint8Array.from(map, (ch) => ch.charCodeAt(0) - 97);
    this.map.forEach((d, i) => {
      this.size[d]++;
      this.lead[d] += this.blue[i] ? 1 : -1;
    });
    this.seats = this.seatCost();
  }

  get wins(): number {
    return this.lead.reduce((n, l) => n + (l > 0 ? 1 : 0), 0);
  }

  get maxDeviation(): number {
    return Math.max(...Array.from(this.size, (s) => Math.abs(s / IDEAL - 1)));
  }

  /** Start a new search for a target, hot enough to leave the current map behind. */
  aim(target: number, steps: number) {
    this.target = target;
    this.temp = START_TEMP;
    this.cooling = (END_TEMP / START_TEMP) ** (1 / steps);
    this.seats = this.seatCost();
  }

  /** How many voters short the map is of `target` safe blue wins and safe red wins everywhere else. */
  private seatCost(): number {
    const s = this.sorted;
    s.set(this.lead);
    s.sort();
    let cost = 0;
    for (let k = 0; k < DISTRICTS; k++) {
      const wantBlue = k >= DISTRICTS - this.target;
      cost += Math.max(0, SAFE_LEAD - (wantBlue ? s[k] : -s[k]));
    }
    return cost;
  }

  /** Try `steps` moves. Returns how many were accepted. */
  run(steps: number): number {
    const { map, blue, size, lead, random } = this;
    let accepted = 0;
    for (let n = 0; n < steps; n++) {
      this.temp = Math.max(END_TEMP, this.temp * this.cooling);
      const i = (random() * CELLS) | 0;
      const around = NEIGHBOURS[i];
      const from = map[i];
      const to = map[around[(random() * around.length) | 0]];
      if (to === from) continue;

      let border = 0;
      for (const j of around) border += (map[j] === from ? 1 : 0) - (map[j] === to ? 1 : 0);
      const uneven = this.populationCost(size[from] - 1) + this.populationCost(size[to] + 1)
        - this.populationCost(size[from]) - this.populationCost(size[to]);

      const swing = blue[i] ? 1 : -1;
      lead[from] -= swing;
      lead[to] += swing;
      const seats = this.seatCost();
      const delta = border * 0.9 + uneven + (seats - this.seats) * 0.9;

      if ((delta <= 0 || random() < Math.exp(-delta / this.temp)) && this.staysConnected(i, from)) {
        map[i] = to;
        size[from]--;
        size[to]++;
        this.seats = seats;
        accepted++;
      } else {
        lead[from] += swing;
        lead[to] -= swing;
      }
    }
    return accepted;
  }

  private populationCost(size: number): number {
    const over = Math.abs(size - IDEAL) - IDEAL * POPULATION_TOLERANCE;
    return over > 0 ? 4 + over * 4 : 0;
  }

  /** Whether a district is still one piece after giving up a cell. */
  private staysConnected(cell: number, district: number): boolean {
    const { map, seen, stack } = this;
    const own = NEIGHBOURS[cell].filter((j) => map[j] === district);
    if (own.length === 0) return false;
    if (own.length === 1) return true;
    const stamp = ++this.stamp;
    seen[cell] = stamp;
    seen[own[0]] = stamp;
    stack[0] = own[0];
    let top = 1;
    let missing = own.length - 1;
    while (top > 0) {
      for (const j of NEIGHBOURS[stack[--top]]) {
        if (seen[j] === stamp || map[j] !== district) continue;
        seen[j] = stamp;
        if (own.includes(j) && --missing === 0) return true;
        stack[top++] = j;
      }
    }
    return false;
  }
}

/** Mean Polsby–Popper score. A circle scores 1, a square 0.785. */
export function compactness(map: ArrayLike<number>): number {
  const area = Array<number>(DISTRICTS).fill(0);
  const edge = Array<number>(DISTRICTS).fill(0);
  for (let i = 0; i < CELLS; i++) {
    area[map[i]]++;
    edge[map[i]] += 4 - NEIGHBOURS[i].filter((j) => map[j] === map[i]).length;
  }
  return area.reduce((sum, a, d) => sum + (4 * Math.PI * a) / edge[d] ** 2, 0) / DISTRICTS;
}

/**
 * Efficiency gap: the difference in wasted votes, as a share of all votes. Positive favours blue.
 * A vote is wasted if it went to the loser, or to the winner beyond the majority they needed.
 */
export function efficiencyGap({ lead, size }: Pick<Annealer, 'lead' | 'size'>): number {
  let wasted = 0;
  for (let d = 0; d < DISTRICTS; d++) {
    const blue = (size[d] + lead[d]) / 2;
    const red = size[d] - blue;
    const needed = Math.floor(size[d] / 2) + 1;
    if (blue > red) wasted += red - (blue - needed);
    else if (red > blue) wasted += red - needed - blue;
  }
  return wasted / CELLS;
}
