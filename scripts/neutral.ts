// Draws Ohio maps without looking at votes, and counts how many districts blue wins in each.
//
//     node scripts/neutral.ts src/data/neutral.json
//
// Each step merges two districts that touch, draws a random spanning tree over them, and cuts it where both halves
// come within 5% of equal population. This is recombination (ReCom), the method from DeFord, Duchin and Solomon (2021).
// Four runs start from very different maps. If they agree, the starting point no longer matters.
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Annealer, compactness, mulberry32, POPULATION_TOLERANCE } from '../src/live/annealer.ts';
import { OHIO } from '../src/live/ohio.ts';

const STEPS = 50_000;
const WARM_UP = 2_000;
const KEEP_EVERY = 10;
/** Blue wins in the map each run starts from. */
const STARTS = [0, 4, 7, 12];

const { around, people, blue, red, districts } = OHIO;
const ideal = Array.from(people).reduce((a, b) => a + b, 0) / districts;
const fits = (size: number) => Math.abs(size / ideal - 1) <= POPULATION_TOLERANCE;

function startingMap(wins: number): Uint8Array {
  const a = new Annealer(OHIO, mulberry32(wins + 1));
  for (let tries = 0; tries < 12; tries++) {
    a.aim(wins, 10_000_000);
    a.run(10_000_000);
    if (a.wins === wins) return a.map;
  }
  throw new Error(`No starting map where blue wins ${wins}`);
}

/** One recombination step. Returns whether the map changed. */
function recombine(map: Uint8Array, random: () => number): boolean {
  const pick = <T>(list: readonly T[]) => list[(random() * list.length) | 0];
  const cell = (random() * map.length) | 0;
  const a = map[cell];
  const b = map[pick(around[cell])];
  if (a === b) return false;

  const parent = new Map([[cell, -1]]);
  const order = [cell];
  const edges: [number, number][] = [];
  const reach = (i: number) => {
    for (const j of around[i]) if ((map[j] === a || map[j] === b) && !parent.has(j)) edges.push([j, i]);
  };
  reach(cell);
  while (edges.length) {
    const at = (random() * edges.length) | 0;
    const [j, from] = edges[at];
    edges[at] = edges[edges.length - 1];
    edges.pop();
    if (parent.has(j)) continue;
    parent.set(j, from);
    order.push(j);
    reach(j);
  }

  const size = new Map(order.map((i) => [i, people[i]]));
  for (let k = order.length - 1; k > 0; k--) {
    const up = parent.get(order[k])!;
    size.set(up, size.get(up)! + size.get(order[k])!);
  }
  const both = size.get(cell)!;
  const cuts = order.slice(1).filter((i) => fits(size.get(i)!) && fits(both - size.get(i)!));
  if (!cuts.length) return false;
  const branch = new Set([pick(cuts)]);
  for (const i of order) {
    if (branch.has(parent.get(i)!)) branch.add(i);
    map[i] = branch.has(i) ? a : b;
  }
  return true;
}

function blueWins(map: Uint8Array): number {
  const lead = Array<number>(districts).fill(0);
  map.forEach((d, i) => (lead[d] += blue[i] - red[i]));
  return lead.filter((l) => l > 0).length;
}

function run(start: number): number[] {
  const map = startingMap(start).slice();
  const random = mulberry32(1000 + start);
  const counts = Array<number>(districts + 1).fill(0);
  let tidy = 0;
  for (let step = 0, kept = 0; step < WARM_UP + STEPS; ) {
    if (!recombine(map, random)) continue;
    if (++step <= WARM_UP || step % KEEP_EVERY) continue;
    counts[blueWins(map)]++;
    tidy += (compactness(map, OHIO) - tidy) / ++kept;
  }
  console.log(`from ${start} wins`, counts.join(' '), 'compactness', tidy.toFixed(3));
  return counts;
}

if (isMainThread) {
  // One thread per run.
  const runs = await Promise.all(STARTS.map((start) => new Promise<number[]>((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: start }).on('message', done).on('error', fail);
  })));
  const wins = runs[0].map((_, k) => runs.reduce((sum, r) => sum + r[k], 0));
  console.log('all', wins.join(' '));
  writeFileSync(process.argv[2], `${JSON.stringify({ maps: wins.reduce((a, b) => a + b, 0), wins })}\n`);
} else {
  parentPort!.postMessage(run(workerData));
}
