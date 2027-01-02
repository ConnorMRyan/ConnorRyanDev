import { DISTRICTS, plans, SIZE, voters } from '../redistricting.ts';

const CELLS = SIZE * SIZE;
/** People in an average district. Every place is scaled to this, so the scoring below suits them all. */
const IDEAL = CELLS / DISTRICTS;
/** How far a district may drift from equal population, as a share of the average. */
export const POPULATION_TOLERANCE = 0.05;
/** What a search cares about. `safeLead` is the lead, in voters, that counts as a safe win. */
interface Scoring { safeLead: number; startTemp: number; border: number; seats: number }
const TIDY: Scoring = { safeLead: 5, startTemp: 2.5, border: 0.9, seats: 0.9 };
/** For results at the edge of what the votes allow: accept narrow wins and messier borders. */
const PUSH: Scoring = { safeLead: 1, startTemp: 6, border: 0.4, seats: 4 };
const END_TEMP = 0.12;

/** Somewhere to divide: cells with people in them, and which cells touch. */
export interface Place {
  /** Cells along one side of the square picture. */
  side: number;
  /** Where each cell sits in the picture, row by row. */
  at: readonly number[];
  around: readonly number[][];
  people: ArrayLike<number>;
  blue: ArrayLike<number>;
  red: ArrayLike<number>;
  districts: number;
  start: Uint8Array;
  /** The fewest and most blue wins that tidy maps reach. Beyond them, the search pushes harder. */
  tidy?: readonly [number, number];
}

const NEIGHBOURS: readonly number[][] = Array.from({ length: CELLS }, (_, i) => {
  const c = i % SIZE;
  const out: number[] = [];
  if (i >= SIZE) out.push(i - SIZE);
  if (i < CELLS - SIZE) out.push(i + SIZE);
  if (c > 0) out.push(i - 1);
  if (c < SIZE - 1) out.push(i + 1);
  return out;
});

export const letters = (map: string) => Uint8Array.from(map, (ch) => ch.charCodeAt(0) - 97);

/** The made-up city: one voter in every cell, and as many blue voters as red. */
export function madeUp(map: string): Place {
  return {
    side: SIZE,
    at: NEIGHBOURS.map((_, i) => i),
    around: NEIGHBOURS,
    people: NEIGHBOURS.map(() => 1),
    blue: Array.from(voters, (v) => (v === '0' ? 1 : 0)),
    red: Array.from(voters, (v) => (v === '0' ? 0 : 1)),
    districts: DISTRICTS,
    start: letters(map),
  };
}
export const CITY = madeUp(plans.find((p) => p.wins === DISTRICTS / 2)!.map);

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
  readonly place: Place;
  /** Blue's lead over red in each district, and its people, both scaled so an average district holds IDEAL. */
  readonly lead: Float64Array;
  readonly size: Float64Array;
  target: number;
  private readonly people: Float64Array;
  private readonly swing: Float64Array;
  private readonly random: () => number;
  private readonly seen: Uint32Array;
  private readonly stack: Uint16Array;
  private readonly sorted: Float64Array;
  private stamp = 0;
  private temp = END_TEMP;
  private cooling = 1;
  private scoring = TIDY;
  private seats: number;

  constructor(place: Place, random: () => number = Math.random) {
    const n = place.at.length;
    const sum = (v: ArrayLike<number>) => Array.from(v).reduce((a, b) => a + b, 0);
    const perPerson = (IDEAL * place.districts) / sum(place.people);
    const perVote = (IDEAL * place.districts) / (sum(place.blue) + sum(place.red));
    this.place = place;
    this.random = random;
    this.map = place.start.slice();
    this.people = Float64Array.from(place.people, (v) => v * perPerson);
    this.swing = Float64Array.from({ length: n }, (_, i) => (place.blue[i] - place.red[i]) * perVote);
    this.lead = new Float64Array(place.districts);
    this.size = new Float64Array(place.districts);
    this.sorted = new Float64Array(place.districts);
    this.seen = new Uint32Array(n);
    this.stack = new Uint16Array(n);
    this.target = Math.floor(place.districts / 2);
    this.map.forEach((d, i) => {
      this.size[d] += this.people[i];
      this.lead[d] += this.swing[i];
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
    const { tidy } = this.place;
    this.scoring = tidy && (target < tidy[0] || target > tidy[1]) ? PUSH : TIDY;
    this.temp = this.scoring.startTemp;
    this.cooling = (END_TEMP / this.temp) ** (1 / steps);
    this.seats = this.seatCost();
  }

  /** How many voters short the map is of `target` safe blue wins and safe red wins everywhere else. */
  private seatCost(): number {
    const s = this.sorted;
    const { safeLead } = this.scoring;
    s.set(this.lead);
    s.sort();
    let cost = 0;
    for (let k = 0; k < s.length; k++) {
      const wantBlue = k >= s.length - this.target;
      cost += Math.max(0, safeLead - (wantBlue ? s[k] : -s[k]));
    }
    return cost;
  }

  /** Try `steps` moves. Returns how many were accepted. */
  run(steps: number): number {
    const { map, people, swing, size, lead, random } = this;
    const { around: touching } = this.place;
    const { border: perBorder, seats: perSeat } = this.scoring;
    let accepted = 0;
    for (let n = 0; n < steps; n++) {
      this.temp = Math.max(END_TEMP, this.temp * this.cooling);
      const i = (random() * map.length) | 0;
      const around = touching[i];
      const from = map[i];
      const to = map[around[(random() * around.length) | 0]];
      if (to === from) continue;

      let border = 0;
      for (const j of around) border += (map[j] === from ? 1 : 0) - (map[j] === to ? 1 : 0);
      const uneven = this.populationCost(size[from] - people[i]) + this.populationCost(size[to] + people[i])
        - this.populationCost(size[from]) - this.populationCost(size[to]);

      lead[from] -= swing[i];
      lead[to] += swing[i];
      const seats = this.seatCost();
      const delta = border * perBorder + uneven + (seats - this.seats) * perSeat;

      if ((delta <= 0 || random() < Math.exp(-delta / this.temp)) && this.staysConnected(i, from)) {
        map[i] = to;
        size[from] -= people[i];
        size[to] += people[i];
        this.seats = seats;
        accepted++;
      } else {
        lead[from] += swing[i];
        lead[to] -= swing[i];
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
    const { around } = this.place;
    const own = around[cell].filter((j) => map[j] === district);
    if (own.length === 0) return false;
    if (own.length === 1) return true;
    const stamp = ++this.stamp;
    seen[cell] = stamp;
    seen[own[0]] = stamp;
    stack[0] = own[0];
    let top = 1;
    let missing = own.length - 1;
    while (top > 0) {
      for (const j of around[stack[--top]]) {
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
export function compactness(map: ArrayLike<number>, { around, districts }: Place = CITY): number {
  const area = Array<number>(districts).fill(0);
  const edge = Array<number>(districts).fill(0);
  for (let i = 0; i < map.length; i++) {
    area[map[i]]++;
    edge[map[i]] += 4 - around[i].filter((j) => map[j] === map[i]).length;
  }
  return area.reduce((sum, a, d) => sum + (4 * Math.PI * a) / edge[d] ** 2, 0) / districts;
}

export interface Tally { blue: number; red: number; people: number }

/** The votes and people in each district. */
export function tally(map: ArrayLike<number>, place: Place = CITY): Tally[] {
  const all = Array.from({ length: place.districts }, () => ({ blue: 0, red: 0, people: 0 }));
  for (let i = 0; i < map.length; i++) {
    const d = all[map[i]];
    d.blue += place.blue[i];
    d.red += place.red[i];
    d.people += place.people[i];
  }
  return all;
}

/**
 * Efficiency gap: the difference in wasted votes, as a share of all votes. Positive favours blue.
 * A vote is wasted if it went to the loser, or to the winner beyond the majority they needed.
 */
export function efficiencyGap(map: ArrayLike<number>, place: Place = CITY): number {
  let wasted = 0;
  let all = 0;
  for (const { blue, red } of tally(map, place)) {
    const needed = Math.floor((blue + red) / 2) + 1;
    all += blue + red;
    if (blue > red) wasted += red - (blue - needed);
    else if (red > blue) wasted += red - needed - blue;
  }
  return wasted / all;
}
