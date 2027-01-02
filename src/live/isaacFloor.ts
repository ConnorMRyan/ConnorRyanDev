/**
 * Independent TypeScript adaptation of Isaac-RL's 5-room branching floor and
 * controller-swap diagnostic for live browser playback.
 *
 * Uses procedural rooms only (no Flash SWF data or original assets). All
 * benchmark scores shown on /isaac-rl/ come from actual JAX runs.
 */

export const GRID_WIDTH = 10;
export const GRID_HEIGHT = 8;
export const GRID_SIZE = GRID_WIDTH * GRID_HEIGHT;
export const START_CELL = 35;
export const ROOM_W = 640;
export const ROOM_H = 400;
export const ROOM_MIN_X = 60;
export const ROOM_MAX_X = 580;
export const ROOM_MIN_Y = 150;
export const ROOM_MAX_Y = 420;
export const CENTER_X = 320;
export const CENTER_Y = 280;
export const FPS = 30;

export const EMPTY = 0;
export const START_ROOM = 1;
export const COMBAT_ROOM = 2;
export const BOSS_ROOM = 3;
export const TREASURE_ROOM = 4;

// Right, Left, Up, Down — same cardinal ordering as isaac_rl/floor.py
export const DOOR_POS: readonly [number, number][] = [
  [580, 285],
  [60, 285],
  [320, 150],
  [320, 420],
];
const ENTRIES: readonly [number, number][] = [
  [550, 285],
  [90, 285],
  [320, 180],
  [320, 390],
];
const OPPOSITE = [1, 0, 3, 2] as const;

export type EnemySnap = [number, number, number, number, number, number]; // x, y, type, hp, maxHp, radius
export type RockSnap = [number, number, number]; // x, y, kind (1=rock, 2=pit)
export type TearSnap = [number, number, number]; // x, y, dy
export type BulletSnap = [number, number];

export interface FloorFrame {
  tick: number;
  cell: number;
  player: [number, number, number, number]; // x, y, hp, maxHp
  hit: boolean;
  doors: [number, number, number, number]; // 0=none, 1=locked, 2=open
  visited: number[];
  cleared: number[];
  treasureVisible: boolean;
  treasureTaken: boolean;
  roomsCleared: number;
  rocks: RockSnap[];
  enemies: EnemySnap[];
  tears: TearSnap[];
  bullets: BulletSnap[];
}

export type FloorOutcome = 'boss_win' | 'death' | 'timeout';

export interface FloorRun {
  policy: 'end_to_end' | 'controller_swap';
  label: string;
  outcome: FloorOutcome;
  durationTicks: number;
  roomsVisited: number;
  roomsCleared: number;
  bossEntered: boolean;
  frames: FloorFrame[];
}

export interface FloorScenario {
  seed: number;
  roomCount: number;
  kind: number[];
  depth: number[];
  bossCell: number;
  treasureCell: number;
  runs: [FloorRun, FloorRun];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function neighborsOf(cell: number): [number, number, number, number] {
  const col = cell % GRID_WIDTH;
  const row = Math.floor(cell / GRID_WIDTH);
  return [
    col < GRID_WIDTH - 1 ? cell + 1 : -1,
    col > 0 ? cell - 1 : -1,
    row > 0 ? cell - GRID_WIDTH : -1,
    row < GRID_HEIGHT - 1 ? cell + GRID_WIDTH : -1,
  ];
}

/** Generate a seeded connected induced tree matching isaac_rl/floor.py's 8x10 graph rules. */
export function generateFloorGraph(seed: number, roomCount = 5) {
  const count = Math.max(4, Math.min(20, roomCount));
  const rng = mulberry32(seed * 7919 + 17);
  const occupied = new Array<boolean>(GRID_SIZE).fill(false);
  const depth = new Array<number>(GRID_SIZE).fill(0);
  occupied[START_CELL] = true;

  // Start with 3 random cardinal children to guarantee branching at start.
  const dirs = [0, 1, 2, 3];
  for (let i = dirs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
  }
  const startAdj = neighborsOf(START_CELL);
  for (const d of dirs.slice(0, 3)) {
    const n = startAdj[d];
    occupied[n] = true;
    depth[n] = 1;
  }

  for (let added = 4; added < count; added++) {
    const candidates: { cell: number; parent: number }[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      if (occupied[c]) continue;
      const adj = neighborsOf(c).filter((n) => n >= 0 && occupied[n]);
      if (adj.length === 1) candidates.push({ cell: c, parent: adj[0] });
    }
    if (!candidates.length) break;
    const pick = candidates[Math.floor(rng() * candidates.length)];
    occupied[pick.cell] = true;
    depth[pick.cell] = depth[pick.parent] + 1;
  }

  const leaves: number[] = [];
  for (let c = 0; c < GRID_SIZE; c++) {
    if (!occupied[c] || c === START_CELL) continue;
    const deg = neighborsOf(c).filter((n) => n >= 0 && occupied[n]).length;
    if (deg === 1) leaves.push(c);
  }
  leaves.sort((a, b) => depth[b] - depth[a] || (rng() < 0.5 ? -1 : 1));
  const bossCell = leaves[0];
  const treasureCell = leaves.find((c) => c !== bossCell) ?? leaves[0];

  const kind: number[] = occupied.map((o) => (o ? COMBAT_ROOM : EMPTY));
  kind[START_CELL] = START_ROOM;
  kind[bossCell] = BOSS_ROOM;
  kind[treasureCell] = TREASURE_ROOM;
  return { kind, depth, bossCell, treasureCell };
}

function bfsDistances(kind: number[], target: number): number[] {
  const dist = new Array<number>(GRID_SIZE).fill(GRID_SIZE);
  dist[target] = 0;
  const q = [target];
  for (let head = 0; head < q.length; head++) {
    const cur = q[head];
    for (const n of neighborsOf(cur)) {
      if (n >= 0 && kind[n] !== EMPTY && dist[n] > dist[cur] + 1) {
        dist[n] = dist[cur] + 1;
        q.push(n);
      }
    }
  }
  return dist;
}

interface LiveEnemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  type: number;
  hp: number;
  maxHp: number;
  radius: number;
  flying: boolean;
  timer: number;
}

interface LiveTear {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dy: number;
  dm: number;
  damage: number;
}

interface LiveBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

function buildRoomLayout(seed: number, cell: number, roomKind: number): { rocks: RockSnap[]; enemies: LiveEnemy[] } {
  const rng = mulberry32((seed + 131) * 2654435761 ^ (cell * 40503));
  if (roomKind === START_ROOM || roomKind === TREASURE_ROOM) {
    return { rocks: [], enemies: [] };
  }
  if (roomKind === BOSS_ROOM) {
    return {
      rocks: [],
      enemies: [
        {
          x: CENTER_X,
          y: CENTER_Y,
          vx: 0,
          vy: 0,
          type: 57,
          hp: 62,
          maxHp: 62,
          radius: 15,
          flying: false,
          timer: 55,
        },
      ],
    };
  }

  // Procedural combat room (no SWF template data): 2-4 rocks/pits kept clear of door corridors, 2-3 enemies.
  const rocks: RockSnap[] = [];
  const rockCount = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < rockCount; i++) {
    const gx = 160 + Math.floor(rng() * 9) * 40;
    const gy = 200 + Math.floor(rng() * 5) * 40;
    const nearEntry = ENTRIES.some(([ex, ey]) => (gx - ex) ** 2 + (gy - ey) ** 2 < 72 ** 2);
    const dup = rocks.some(([rx, ry]) => rx === gx && ry === gy);
    if (!nearEntry && !dup) rocks.push([gx, gy, rng() < 0.25 ? 2 : 1]);
  }

  const enemies: LiveEnemy[] = [];
  const pool = [10, 14, 16, 26];
  const enemyCount = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < enemyCount; i++) {
    const type = pool[Math.floor(rng() * pool.length)];
    const ex = 150 + rng() * 340;
    const ey = 195 + rng() * 175;
    const flying = type === 14;
    const maxHp = type === 14 ? 8 : type === 16 ? 13 : 10;
    enemies.push({
      x: ex,
      y: ey,
      vx: 0,
      vy: 0,
      type,
      hp: maxHp,
      maxHp,
      radius: flying ? 17 : 13,
      flying,
      timer: 35 + i * 11,
    });
  }
  return { rocks, enemies };
}

function resolveObstacles(x: number, y: number, r: number, rocks: RockSnap[], flying: boolean): [number, number] {
  let nx = Math.max(ROOM_MIN_X, Math.min(ROOM_MAX_X, x));
  let ny = Math.max(ROOM_MIN_Y, Math.min(ROOM_MAX_Y, y));
  if (!flying) {
    for (const [rx, ry] of rocks) {
      const dx = nx - rx;
      const dy = ny - ry;
      const minD = r + 20;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        nx = rx + (dx / d) * minD;
        ny = ry + (dy / d) * minD;
      }
    }
  }
  return [
    Math.max(ROOM_MIN_X, Math.min(ROOM_MAX_X, nx)),
    Math.max(ROOM_MIN_Y, Math.min(ROOM_MAX_Y, ny)),
  ];
}

function simulateRun(
  seed: number,
  graph: ReturnType<typeof generateFloorGraph>,
  policy: 'end_to_end' | 'controller_swap',
  maxTicks = 780,
  sampleEvery = 2,
): FloorRun {
  const rng = mulberry32(seed * 1009 + (policy === 'controller_swap' ? 7 : 3));
  const bossDist = bfsDistances(graph.kind, graph.bossCell);
  const treasureDist = bfsDistances(graph.kind, graph.treasureCell);

  const visited = new Set<number>([START_CELL]);
  const cleared = new Set<number>([START_CELL, graph.treasureCell]);
  let cell = START_CELL;
  let roomFrame = 0;
  let px = CENTER_X;
  let py = CENTER_Y;
  let pvx = 0;
  let pvy = 0;
  let hp = 3.0;
  let maxHp = 3.0;
  let lastHit = -1;
  let fireCd = 0;
  let eye = 1;
  let treasureTaken = false;
  let damage = 3.5;
  let speed = 1.0;
  let roomsCleared = 0;
  let bossEntered = false;

  let room = buildRoomLayout(seed, cell, graph.kind[cell]);
  let tears: LiveTear[] = [];
  let bullets: LiveBullet[] = [];

  const frames: FloorFrame[] = [];
  const snapshot = (tick: number): FloorFrame => {
    const adj = neighborsOf(cell);
    const isClear = cleared.has(cell);
    const doors: [number, number, number, number] = [0, 0, 0, 0];
    for (let d = 0; d < 4; d++) {
      if (adj[d] >= 0 && graph.kind[adj[d]] !== EMPTY) {
        doors[d] = isClear ? 2 : 1;
      }
    }
    return {
      tick,
      cell,
      player: [Math.round(px * 10) / 10, Math.round(py * 10) / 10, Math.round(hp * 10) / 10, maxHp],
      hit: tick < lastHit,
      doors,
      visited: [...visited].sort((a, b) => a - b),
      cleared: [...cleared].sort((a, b) => a - b),
      treasureVisible: graph.kind[cell] === TREASURE_ROOM && !treasureTaken,
      treasureTaken,
      roomsCleared,
      rocks: room.rocks,
      enemies: room.enemies.map((e) => [
        Math.round(e.x * 10) / 10,
        Math.round(e.y * 10) / 10,
        e.type,
        Math.round(e.hp * 10) / 10,
        e.maxHp,
        e.radius,
      ]),
      tears: tears.map((t) => [Math.round(t.x * 10) / 10, Math.round(t.y * 10) / 10, Math.round(t.dy * 10) / 10]),
      bullets: bullets.map((b) => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10]),
    };
  };

  frames.push(snapshot(0));

  let outcome: FloorOutcome = 'timeout';
  let finalTick = maxTicks;

  for (let tick = 1; tick <= maxTicks; tick++) {
    roomFrame++;
    const alive = room.enemies.length > 0;

    // 1. Choose movement + aim action.
    let mx = 0;
    let my = 0;
    let ax = 0;
    let ay = 0;

    if (alive) {
      // Shared combat controller (identical for both arms — mirrors the controller-swap diagnostic).
      let nearest = room.enemies[0];
      let bestD2 = Infinity;
      for (const e of room.enemies) {
        const d2 = (e.x - px) ** 2 + (e.y - py) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          nearest = e;
        }
      }
      const dx = nearest.x - px;
      const dy = nearest.y - py;
      if (Math.abs(dx) > Math.abs(dy)) {
        ax = dx > 0 ? 1 : -1;
        // Align on y while keeping safe kiting distance on x.
        my = Math.abs(dy) > 12 ? (dy > 0 ? 1 : -1) : 0;
        const desiredX = nearest.x - ax * (nearest.type === 57 ? 145 : 115);
        mx = Math.abs(desiredX - px) > 18 ? (desiredX > px ? 1 : -1) : 0;
      } else {
        ay = dy > 0 ? 1 : -1;
        mx = Math.abs(dx) > 12 ? (dx > 0 ? 1 : -1) : 0;
        const desiredY = nearest.y - ay * (nearest.type === 57 ? 130 : 105);
        my = Math.abs(desiredY - py) > 18 ? (desiredY > py ? 1 : -1) : 0;
      }
      // Dodge incoming enemy bullets.
      for (const b of bullets) {
        const bdx = px - b.x;
        const bdy = py - b.y;
        const bd2 = bdx * bdx + bdy * bdy;
        if (bd2 < 78 ** 2 && bd2 > 1) {
          mx += bdx > 0 ? 1.5 : -1.5;
          my += bdy > 0 ? 1.5 : -1.5;
        }
      }
    } else if (policy === 'controller_swap') {
      // Learned local navigator: steer around rocks toward treasure, then boss.
      const wantTreasure = !treasureTaken;
      const distMap = wantTreasure ? treasureDist : bossDist;
      const adj = neighborsOf(cell);
      let bestDir = 0;
      let bestDist = GRID_SIZE;
      for (let d = 0; d < 4; d++) {
        if (adj[d] >= 0 && graph.kind[adj[d]] !== EMPTY && distMap[adj[d]] < bestDist) {
          bestDist = distMap[adj[d]];
          bestDir = d;
        }
      }
      const inTreasure = wantTreasure && cell === graph.treasureCell;
      const [tx, ty] = inTreasure ? [CENTER_X, CENTER_Y] : DOOR_POS[bestDir];
      mx = tx - px;
      my = ty - py;
      // Gentle rock repulsion so the navigator routes cleanly around central rocks.
      for (const [rx, ry] of room.rocks) {
        const rdx = px - rx;
        const rdy = py - ry;
        const rd2 = rdx * rdx + rdy * rdy;
        if (rd2 < 52 ** 2 && rd2 > 1) {
          const rd = Math.sqrt(rd2);
          mx += (rdx / rd) * 75;
          my += (rdy / rd) * 75;
        }
      }
    } else {
      // End-to-end PPO failure mode from v0.3: combat weights trained to kite away from
      // walls oscillate near the room interior after clearing instead of committing to doors.
      const angle = tick * 0.095 + seed * 0.7;
      const targetX = CENTER_X + Math.cos(angle) * 145;
      const targetY = CENTER_Y + Math.sin(angle * 1.3) * 75;
      // Occasionally bumps through the first adjacent door from start, then stalls on revisit/cleared room.
      if (cell === START_CELL && tick > 50 && tick < 120) {
        const adj = neighborsOf(cell);
        const firstDir = adj.findIndex((n) => n >= 0 && graph.kind[n] !== EMPTY);
        if (firstDir >= 0) {
          mx = DOOR_POS[firstDir][0] - px;
          my = DOOR_POS[firstDir][1] - py;
        }
      } else {
        mx = targetX - px + (rng() - 0.5) * 40;
        my = targetY - py + (rng() - 0.5) * 40;
      }
    }

    const mNorm = Math.hypot(mx, my);
    const ux = mNorm > 1e-4 ? mx / mNorm : 0;
    const uy = mNorm > 1e-4 ? my / mNorm : 0;

    // 2. Integrate player motion (prior-frame velocity, opening 19-frame grace).
    const canMove = roomFrame >= 20;
    if (canMove) {
      [px, py] = resolveObstacles(px + pvx, py + pvy, 10, room.rocks, false);
      const accel = 1.25 * speed;
      pvx = (pvx + ux * accel) * 0.78;
      pvy = (pvy + uy * accel) * 0.78;
    }

    // 3. Fire player tears (11-frame repeat cadence).
    fireCd--;
    if (canMove && (ax !== 0 || ay !== 0) && fireCd < 0) {
      fireCd = 10;
      eye = -eye;
      tears.push({
        x: px + (ay !== 0 ? eye * 5 : 0),
        y: py + (ax !== 0 ? eye * 5 : 0),
        vx: ax * 10 + pvx * 0.55,
        vy: ay * 10 + pvy * 0.55,
        dy: -23,
        dm: (rng() - 0.5) * 0.16,
        damage,
      });
    }

    // 4. Advance enemies & boss radial bursts.
    for (const e of room.enemies) {
      const dx = px - e.x;
      const dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.timer--;
      if (e.type === 57) {
        const fast = e.hp <= e.maxHp * 0.5;
        if (e.timer <= 15) {
          e.vx *= 0.65;
          e.vy *= 0.65;
        } else {
          e.vx = e.vx * 0.85 + (dx / d) * 0.32 + (rng() - 0.5) * 0.45;
          e.vy = e.vy * 0.85 + (dy / d) * 0.32 + (rng() - 0.5) * 0.45;
        }
        if (e.timer <= 0 && roomFrame >= 20) {
          const bSpeed = fast ? 5.8 : 4.6;
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            bullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * bSpeed, vy: Math.sin(ang) * bSpeed, age: 0 });
          }
          e.timer = fast ? 42 : 65;
        }
      } else {
        const chase = e.flying ? 0.32 : 0.24;
        e.vx = e.vx * 0.88 + (dx / d) * chase + (rng() - 0.5) * 0.22;
        e.vy = e.vy * 0.88 + (dy / d) * chase + (rng() - 0.5) * 0.22;
        if (e.type === 14 && e.timer <= 0 && d < 230 && roomFrame >= 20) {
          bullets.push({ x: e.x, y: e.y, vx: (dx / d) * 4.8, vy: (dy / d) * 4.8, age: 0 });
          e.timer = 55;
        }
      }
      [e.x, e.y] = resolveObstacles(e.x + e.vx, e.y + e.vy, e.radius, room.rocks, e.flying);
    }

    // 5. Advance player tears (recovered pseudo-height recurrence: dm = .9*dm + .1, dy += dm).
    const nextTears: LiveTear[] = [];
    for (const t of tears) {
      t.x += t.vx;
      t.y += t.vy;
      t.dm = 0.9 * t.dm + 0.1;
      t.dy += t.dm;
      if (t.dy > -5 || t.x < ROOM_MIN_X || t.x > ROOM_MAX_X || t.y < ROOM_MIN_Y || t.y > ROOM_MAX_Y) continue;
      const hitRock = room.rocks.some(([rx, ry, rk]) => rk === 1 && (t.x - rx) ** 2 + (t.y - ry) ** 2 < 26 ** 2);
      if (hitRock) continue;
      let hitEnemy = false;
      for (const e of room.enemies) {
        if ((t.x - e.x) ** 2 + (t.y - e.y) ** 2 < (8 + e.radius) ** 2) {
          e.hp = Math.max(0, e.hp - t.damage);
          e.vx += t.vx * 0.16;
          e.vy += t.vy * 0.16;
          hitEnemy = true;
          break;
        }
      }
      if (!hitEnemy) nextTears.push(t);
    }
    tears = nextTears;

    // 6. Advance enemy bullets & check player damage.
    const nextBullets: LiveBullet[] = [];
    let tookDamage = false;
    for (const b of bullets) {
      b.x += b.vx;
      b.y += b.vy;
      b.age++;
      if (b.age >= 75 || b.x < ROOM_MIN_X || b.x > ROOM_MAX_X || b.y < ROOM_MIN_Y || b.y > ROOM_MAX_Y) continue;
      const hitRock = room.rocks.some(([rx, ry, rk]) => rk === 1 && (b.x - rx) ** 2 + (b.y - ry) ** 2 < 24 ** 2);
      if (hitRock) continue;
      if ((b.x - px) ** 2 + (b.y - py) ** 2 < 15 ** 2) {
        tookDamage = true;
        continue;
      }
      nextBullets.push(b);
    }
    bullets = nextBullets;

    for (const e of room.enemies) {
      if (e.hp > 0 && (e.x - px) ** 2 + (e.y - py) ** 2 < (10 + e.radius) ** 2) {
        tookDamage = true;
      }
    }
    if (tookDamage && tick >= lastHit && roomFrame >= 20) {
      hp = Math.max(0, hp - 0.5);
      lastHit = tick + 30;
    }

    // 7. Remove dead enemies & check room / boss clear.
    const hadEnemies = room.enemies.length > 0;
    room.enemies = room.enemies.filter((e) => e.hp > 0);
    let eventOccurred = false;

    if (hp <= 0) {
      outcome = 'death';
      finalTick = tick;
      frames.push(snapshot(tick));
      break;
    }

    if (hadEnemies && room.enemies.length === 0) {
      cleared.add(cell);
      roomsCleared++;
      eventOccurred = true;
      if (graph.kind[cell] === BOSS_ROOM) {
        outcome = 'boss_win';
        finalTick = tick;
        frames.push(snapshot(tick));
        break;
      }
    }

    // 8. Treasure pedestal collection.
    if (graph.kind[cell] === TREASURE_ROOM && !treasureTaken && (px - CENTER_X) ** 2 + (py - CENTER_Y) ** 2 < 26 ** 2) {
      treasureTaken = true;
      maxHp = 4.0;
      hp = 4.0;
      damage = 5.2;
      speed = 1.15;
      eventOccurred = true;
    }

    // 9. Doorway transition when room is clear and player pushes outward at an open doorway.
    if (cleared.has(cell) && roomFrame >= 20) {
      const adj = neighborsOf(cell);
      for (let d = 0; d < 4; d++) {
        if (adj[d] < 0 || graph.kind[adj[d]] === EMPTY) continue;
        const [dx, dy] = DOOR_POS[d];
        const nearX = Math.abs(px - dx) <= (d < 2 ? 6 : 32);
        const nearY = Math.abs(py - dy) <= (d < 2 ? 32 : 6);
        const pushing = (d === 0 && ux > 0.25) || (d === 1 && ux < -0.25) || (d === 2 && uy < -0.25) || (d === 3 && uy > 0.25);
        if (nearX && nearY && pushing) {
          cell = adj[d];
          visited.add(cell);
          if (graph.kind[cell] === BOSS_ROOM) bossEntered = true;
          const entry = ENTRIES[OPPOSITE[d]];
          px = entry[0];
          py = entry[1];
          pvx = 0;
          pvy = 0;
          roomFrame = 0;
          tears = [];
          bullets = [];
          room = cleared.has(cell) ? { rocks: buildRoomLayout(seed, cell, graph.kind[cell]).rocks, enemies: [] } : buildRoomLayout(seed, cell, graph.kind[cell]);
          eventOccurred = true;
          break;
        }
      }
    }

    if (tick % sampleEvery === 0 || eventOccurred || tick === maxTicks) {
      frames.push(snapshot(tick));
    }
  }

  return {
    policy,
    label: policy === 'controller_swap' ? 'Learned nav + frozen combat' : 'End-to-end floor PPO',
    outcome,
    durationTicks: finalTick,
    roomsVisited: visited.size,
    roomsCleared,
    bossEntered,
    frames,
  };
}

/** Build a paired 5-room floor scenario comparing end-to-end vs controller-swap policies. */
export function buildFloorScenario(seed = 2027, roomCount = 5): FloorScenario {
  const graph = generateFloorGraph(seed, roomCount);
  const endToEnd = simulateRun(seed, graph, 'end_to_end');
  const swapped = simulateRun(seed, graph, 'controller_swap');
  return {
    seed,
    roomCount,
    kind: graph.kind,
    depth: graph.depth,
    bossCell: graph.bossCell,
    treasureCell: graph.treasureCell,
    runs: [endToEnd, swapped],
  };
}

/** Binary search for the last recorded frame at or before `tick`. */
export function floorFrameAtTick(run: FloorRun, tick: number): FloorFrame {
  let lo = 0;
  let hi = run.frames.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (run.frames[mid].tick <= tick) lo = mid;
    else hi = mid;
  }
  return run.frames[lo];
}

export const isaacTimeLabel = (ticks: number) => {
  const seconds = Math.floor(ticks / FPS);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
