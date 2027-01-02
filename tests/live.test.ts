import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Annealer, compactness, efficiencyGap, madeUp, mulberry32, POPULATION_TOLERANCE, tally, type Place } from '../src/live/annealer.ts';
import { OHIO } from '../src/live/ohio.ts';
import { BUDGET, LANDSCAPES, moved, Race } from '../src/live/optimizers.ts';
import { drawn, maze, Population, randomMaze, SIZES, TRAP_SIZES, trapMaze } from '../src/live/sharing.ts';
import { blocked, castRay, distances, Game, IDLE, isWall, SPRITES, WEAPONS } from '../src/dooom/engine.ts';
import { LEVELS } from '../src/dooom/maps.ts';
import { synthesize } from '../src/dooom/sound.ts';
import neutral from '../src/data/neutral.json' with { type: 'json' };
import { DISTRICTS, plans, voters } from '../src/redistricting.ts';

const even = plans.find((p) => p.wins === 9)!.map;
const STEPS = 3_000_000;

function pieces(map: Uint8Array, { around }: Place = madeUp(even)): number {
  const seen = new Set<number>();
  let count = 0;
  map.forEach((d, start) => {
    if (seen.has(start)) return;
    count++;
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      for (const j of around[stack.pop()!]) {
        if (map[j] !== d || seen.has(j)) continue;
        seen.add(j);
        stack.push(j);
      }
    }
  });
  return count;
}

for (const target of [2, 9, 14]) {
  test(`the live search draws a legal map where blue wins ${target}`, () => {
    const found = [1, 2, 3, 4].some((seed) => {
      const a = new Annealer(madeUp(even), mulberry32(seed));
      a.aim(target, STEPS);
      a.run(STEPS);
      assert.equal(pieces(a.map), DISTRICTS, 'every district is one piece');
      assert.ok(a.maxDeviation <= POPULATION_TOLERANCE + 1e-9, `population is off by ${a.maxDeviation}`);
      const lead = Array<number>(DISTRICTS).fill(0);
      a.map.forEach((d, i) => (lead[d] += voters[i] === '0' ? 1 : -1));
      assert.deepEqual([...a.lead], lead, 'running totals match a recount');
      return a.wins === target;
    });
    assert.ok(found);
  });
}

for (const target of [0, 2, 7, 9, 12]) {
  test(`the live search draws a legal Ohio map where blue wins ${target}`, () => {
    const found = [1, 2, 3, 4, 5, 6].some((seed) => {
      const a = new Annealer(OHIO, mulberry32(seed));
      a.aim(target, 10_000_000);
      a.run(10_000_000);
      assert.equal(pieces(a.map, OHIO), OHIO.districts, 'every district is one piece');
      assert.ok(a.maxDeviation <= POPULATION_TOLERANCE + 1e-9, `population is off by ${a.maxDeviation}`);
      const lead = Array<number>(OHIO.districts).fill(0);
      a.map.forEach((d, i) => (lead[d] += OHIO.blue[i] - OHIO.red[i]));
      assert.equal(lead.filter((l) => l > 0).length, a.wins, 'wins match a recount of real votes');
      return a.wins === target;
    });
    assert.ok(found);
  });
}

test('Ohio keeps every person and vote in the source', () => {
  const sum = (v: ArrayLike<number>) => Array.from(v).reduce((a, b) => a + b, 0);
  // The source holds 11,536,487 people, 2,393,911 votes for blue and 2,840,380 for red. Squares hold whole numbers.
  for (const [got, want] of [[sum(OHIO.people), 11_536_487], [sum(OHIO.blue), 2_393_911], [sum(OHIO.red), 2_840_380]]) {
    assert.ok(Math.abs(got - want) < 100, `${got} against ${want}`);
  }
});

test('district tallies add up to everyone in Ohio', () => {
  const all = tally(OHIO.start, OHIO);
  const sum = (v: ArrayLike<number>) => Array.from(v).reduce((a, b) => a + b, 0);
  assert.equal(all.length, OHIO.districts);
  for (const key of ['people', 'blue', 'red'] as const) {
    assert.equal(all.reduce((n, d) => n + d[key], 0), sum(OHIO[key]));
  }
});

test('the text about neutral maps matches the data', () => {
  const { maps, wins } = neutral;
  assert.equal(maps, 20_000);
  assert.equal(wins.reduce((a, b) => a + b, 0), maps);
  assert.ok(wins[4] + wins[5] + wins[6] > maps * 0.8, 'usually 4 to 6');
  assert.deepEqual([wins.findIndex((n) => n > 0), wins.length - 1 - [...wins].reverse().findIndex((n) => n > 0)], [2, 8]);
});

test('compactness matches the Python simulator', () => {
  for (const p of plans) {
    const map = Uint8Array.from(p.map, (ch) => ch.charCodeAt(0) - 97);
    assert.ok(Math.abs(compactness(map) - p.compactness) < 0.001);
  }
});

test('the efficiency gap favours whoever wins more seats from an even split', () => {
  const gaps = plans.map((p) => efficiencyGap(madeUp(p.map).start));
  assert.ok(gaps[0] < 0 && gaps.at(-1)! > 0);
});

test('CMA-ES finds the bottom of Ackley, and nobody spends more than one step over budget', () => {
  const found = [1, 2, 3, 4, 5].filter((seed) => {
    const race = new Race(LANDSCAPES[0], [2.5, -3], mulberry32(seed));
    race.advance(BUDGET);
    for (const r of race.runners) assert.ok(r.used >= BUDGET && r.used < BUDGET + 25);
    return race.runners.find((r) => r.id === 'cma')!.error < 1e-3;
  });
  assert.ok(found.length >= 4);
});

test('a moved landscape keeps its lowest value, at the new place', () => {
  for (const land of LANDSCAPES) {
    const copy = moved(land);
    assert.ok(Math.abs(land.f(...land.lowest) - land.minimum) < 1e-3);
    assert.ok(Math.abs(copy.f(...copy.lowest) - land.minimum) < 1e-3);
  }
});

test('Powell solves Rastrigin only while its lowest point sits in the center', () => {
  const solved = (land: (typeof LANDSCAPES)[number]) => {
    let count = 0;
    for (let i = 0; i < 100; i++) {
      const race = new Race(land, [-2.4 + 0.53 * (i % 10), -2.3 + 0.5 * Math.floor(i / 10)], mulberry32(i));
      race.advance(BUDGET);
      if (race.runners.find((r) => r.id === 'powell')!.error < 0.01) count++;
    }
    return count;
  };
  const rastrigin = LANDSCAPES.find((l) => l.id === 'rastrigin')!;
  assert.equal(solved(rastrigin), 100);
  assert.ok(solved(moved(rastrigin)) < 40);
});

test('agents that share learn the maze and agents on their own do not', () => {
  const late = (openness: number) => {
    let sum = 0;
    for (let seed = 0; seed < 10; seed++) {
      const p = new Population(openness, mulberry32(seed));
      while (p.history.length < 500) p.tick();
      sum += p.history.slice(-20).reduce((a, b) => a + b) / 20;
    }
    return sum / 10;
  };
  assert.ok(late(0) < 0.1);
  assert.ok(late(0.5) > 0.7);
});

test('every maze size has a way out, and each is a longer walk than the last', () => {
  const routes = SIZES.map((size) => maze(size).route);
  routes.forEach((r, i) => assert.ok(r > (routes[i - 1] ?? 0), `routes: ${routes}`));
});

test('sharing beats learning alone in the biggest maze', () => {
  const late = (openness: number) => {
    const p = new Population(openness, mulberry32(3), { size: SIZES[SIZES.length - 1] });
    while (p.history.length < 600) p.tick();
    return p.history.slice(-20).reduce((a, b) => a + b) / 20;
  };
  assert.ok(late(0) < 0.2);
  assert.ok(late(0.5) > 0.8);
});

test('sharing beats learning alone in random mazes from the builder', () => {
  const custom = randomMaze(15, mulberry32(11));
  assert.ok(custom.route > 0);
  const late = (openness: number) => {
    const p = new Population(openness, mulberry32(201), { custom });
    while (p.history.length < 600) p.tick();
    return p.history.slice(-20).reduce((a, b) => a + b) / 20;
  };
  assert.ok(late(0) < 0.2);
  assert.ok(late(0.5) > 0.8);
});

test('the builder can tell when a drawn maze has no way out', () => {
  const walls = Array<boolean>(81).fill(false);
  assert.equal(drawn(9, walls).route, 16);
  for (let c = 0; c < 9; c++) walls[4 * 9 + c] = true;
  assert.equal(drawn(9, walls).route, -1);
});

test('each trap leaves one way out for its agents', () => {
  for (const size of TRAP_SIZES) {
    const { walls, traps } = trapMaze(size);
    for (const trap of traps) {
      const seen = new Set([0]);
      for (const s of seen) {
        for (const n of [s - size, s + size, s % size ? s - 1 : -1, (s + 1) % size ? s + 1 : -1]) {
          if (walls[n] === false && n !== trap) seen.add(n);
        }
      }
      assert.ok(seen.has(size * size - 1), `${size} by ${size}, trap at ${trap}`);
    }
  }
});

test('with traps, agents that adapt beat agents that trust everything', () => {
  const late = (openness: number, adaptive: boolean) => {
    let sum = 0;
    for (const seed of [201, 202, 203, 204, 205]) {
      const p = new Population(openness, mulberry32(seed), { traps: true, adaptive });
      while (p.history.length < 600) p.tick();
      sum += p.history.slice(-60).reduce((a, b) => a + b) / 60;
    }
    return sum / 5;
  };
  assert.ok(late(1, true) > 0.9);
  assert.ok(late(0.5, false) < 0.6);
});

test('agents that pick their advice all get out of a maze where adapting leaves half of them stuck', () => {
  const late = (options: { adaptive?: boolean; picky?: boolean }) => {
    let sum = 0;
    for (const seed of [201, 202, 203, 204]) {
      const p = new Population(1, mulberry32(seed), { size: 17, traps: true, ...options });
      while (p.history.length < 600) p.tick();
      sum += p.history.slice(-50).reduce((a, b) => a + b) / 50;
    }
    return sum / 4;
  };
  assert.ok(late({ picky: true }) > 0.95);
  assert.ok(late({ adaptive: true }) < 0.7);
});

test('a liar ruins a group that trusts everyone, but not one where trust is earned', () => {
  const after = (trust: boolean) => {
    let sum = 0;
    for (let seed = 201; seed <= 210; seed++) {
      const p = new Population(0.5, mulberry32(seed), { size: 7, liarFrom: 400, trust });
      while (p.history.length < 600) p.tick();
      sum += p.history.slice(-150).reduce((a, b) => a + b) / 150;
    }
    return sum / 10;
  };
  assert.ok(after(false) < 0.2);
  assert.ok(after(true) > 0.8);
});

test('rays stop at walls', () => {
  assert.ok(Math.abs(castRay(LEVELS[0].rows, 1.5, 1.5, Math.PI).depth - 0.5) < 1e-6);
  assert.ok(Math.abs(castRay(LEVELS[0].rows, 1.5, 1.5, 0).depth - 12.5) < 1e-6);
});

test('the autopilot clears the first wave without leaving the map', () => {
  const cleared = [1, 2, 3, 4, 5, 6].filter((seed) => {
    const g = new Game(mulberry32(seed));
    for (let t = 0; t < 120_000 && g.phase === 'playing'; t += 16) {
      if (g.ammo === 0) g.startReload();
      g.update(16, g.autopilot());
      assert.ok(!isWall(g.map, g.x, g.y));
    }
    return g.phase === 'clear';
  });
  assert.ok(cleared.length >= 4, `cleared ${cleared.length} of 6`);
});

/** A game on the first map with one enemy in front of the player, and nothing else around. */
function duel(kind: 'demon' | 'spitter', distance: number): Game {
  const g = new Game(mulberry32(1));
  g.pickups = [];
  g.y = 8.5;
  g.enemies = [{ kind, x: g.x + distance, y: g.y, health: kind === 'demon' ? 3 : 2, flash: 0, charge: 0, quiet: 1e9, angle: 0 }];
  return g;
}

test('every DOOOM map is closed, and its start leads to every open square', () => {
  for (const { rows, start } of LEVELS) {
    assert.ok(rows.length === 15 && rows.every((row) => row.length === 15));
    assert.ok([...rows[0], ...rows[14], ...rows.map((r) => r[0]), ...rows.map((r) => r[14])].every((ch) => ch === '#'));
    const open = rows.join('').replaceAll('#', '').length;
    assert.equal(distances(rows, { x: start[0], y: start[1] }).size, open);
  }
});

test('the shotgun kills a demon up close but not across the room, and the pistol reaches both', () => {
  for (const [weapon, distance, health] of [[1, 2, 0], [1, 10, 2], [0, 2, 2], [0, 10, 2]]) {
    const g = duel('demon', distance);
    const [demon] = g.enemies;
    g.swap(weapon);
    g.update(16, { ...IDLE, fire: true });
    assert.equal(demon.health, health, `${WEAPONS[weapon].name} at ${distance}`);
  }
});

test('shells run out, and bullets do not', () => {
  const g = duel('demon', 10);
  g.enemies[0].health = 1e9;
  g.health = 1e9;
  g.swap(1);
  for (let t = 0; t < 60_000 && g.weapon === 1; t += 16) g.update(16, { ...IDLE, fire: true });
  assert.deepEqual([g.weapon, g.loaded[1], g.shells], [0, 0, 0]);
  for (let t = 0; t < 30_000; t += 16) g.update(16, { ...IDLE, fire: true });
  assert.ok(g.loaded[0] > 0 || g.reload > 0);
});

test('a spitter hits a player who stands still and misses one who steps aside', () => {
  const still = duel('spitter', 3.5);
  for (let t = 0; t < 5000 && still.health === 100; t += 16) still.update(16, IDLE);
  assert.equal(still.health, 88);
  assert.ok(Math.abs(still.hurtFrom) < 0.1, 'the hit came from straight ahead');

  const quick = duel('spitter', 3.5);
  while (quick.fireballs.length === 0) quick.update(16, IDLE);
  while (quick.fireballs.length > 0) quick.update(16, { ...IDLE, strafe: 1 });
  assert.equal(quick.health, 100);
});

test('every sound can be heard without clipping', () => {
  for (const name of ['pistol', 'shotgun', 'reload', 'step', 'growl', 'spit', 'hit', 'death', 'hurt', 'pickup', 'clear', 'dead'] as const) {
    const peak = synthesize(name, 8000).reduce((most, s) => Math.max(most, Math.abs(s)), 0);
    assert.ok(peak > 0.05 && peak <= 1, `${name} peaks at ${peak}`);
  }
});

test('enemies go around corners without touching a wall, and always arrive', () => {
  for (let seed = 0; seed < 5; seed++) {
    const g = new Game(mulberry32(seed));
    g.health = 1e9;
    const first = new Map(g.enemies.map((e) => [e, Math.hypot(e.x - g.x, e.y - g.y)]));
    for (let t = 0; t < 40000; t += 16) {
      g.update(16, { forward: 0, strafe: 0, turn: 0, fire: false });
      for (const e of g.enemies) assert.ok(!blocked(g.map, e.x, e.y, (SPRITES[e.kind].scale * SPRITES[e.kind].ratio) / 2), `${e.x}, ${e.y}`);
    }
    for (const e of g.enemies) assert.ok(Math.hypot(e.x - g.x, e.y - g.y) < 2.5, `started ${first.get(e)} away`);
  }
});

test('the autopilot does not dither when enemies slip in and out of view', () => {
  let [reversals, last, since] = [0, 0, 0];
  for (let seed = 0; seed < 5; seed++) {
    let g = new Game(mulberry32(seed));
    for (let t = 0; t < 60000; t += 16) {
      if (g.phase === 'dead') g = new Game(mulberry32(seed + t));
      else g.nextWave();
      if (g.ammo === 0) g.startReload();
      const input = g.autopilot(16);
      g.update(16, input);
      since += 16;
      const way = Math.abs(input.turn) > 0.15 ? Math.sign(input.turn) : 0;
      if (way && way !== last && since < 300) reversals++;
      if (way) [last, since] = [way, 0];
    }
  }
  // It was about 400 a minute before the autopilot learned to commit.
  assert.ok(reversals / 5 < 40, `${reversals / 5} reversals a minute`);
});
