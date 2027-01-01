/** DOOOM's rules, ported from main.py. Drawing lives in render.ts, so the game can run without a screen. */
export const MAP = [
  '###############',
  '#.............#',
  '#..####..####.#',
  '#..#..#..#..#.#',
  '#..#..#..#..#.#',
  '#.............#',
  '#...##...##...#',
  '#...##...##...#',
  '#.............#',
  '#..####..####.#',
  '#..#..#..#..#.#',
  '#..#..#..#..#.#',
  '#.............#',
  '#.............#',
  '###############',
];

export const isWall = (x: number, y: number) => MAP[Math.floor(y)]?.[Math.floor(x)] !== '.';

export const WEAPONS = [
  { name: 'Pistol', damage: 1, frame: 80 },
  { name: 'Shotgun', damage: 3, frame: 150 },
] as const;
export const WEAPON_FRAMES = 5;
const SPEED = 0.004;
const TURN = 0.002;
const RELOAD_MS = 1500;
const MAX_AMMO = 30;
const TAU = Math.PI * 2;

export type Kind = 'demon' | 'stalker' | 'health' | 'ammo';

const ENEMY = {
  demon: { health: 3, speed: 0.001, damage: 10 },
  stalker: { health: 1, speed: 0.002, damage: 20 },
};
/** Half-width of each sprite in map units, for aiming. */
export const SPRITES: Record<Kind, { scale: number; shift: number; ratio: number }> = {
  demon: { scale: 0.7, shift: 0.27, ratio: 0.8 },
  stalker: { scale: 0.5, shift: 0.5, ratio: 0.8 },
  health: { scale: 0.4, shift: 0.6, ratio: 1 },
  ammo: { scale: 0.4, shift: 0.6, ratio: 1 },
};

/** Half the width of the player, which keeps the view out of the walls. */
const BODY = 0.2;
const width = (kind: Kind) => (SPRITES[kind].scale * SPRITES[kind].ratio) / 2;

interface Spot {
  x: number;
  y: number;
}

export interface Thing {
  kind: Kind;
  x: number;
  y: number;
  health: number;
  flash: number;
}

export interface Input {
  forward: number;
  strafe: number;
  turn: number;
  fire: boolean;
}
export const IDLE: Input = { forward: 0, strafe: 0, turn: 0, fire: false };

export type Phase = 'playing' | 'clear' | 'dead';

/** Distance to the wall along a ray, and which face and part of the brick it hit. */
export function castRay(x: number, y: number, angle: number) {
  const [dx, dy] = [Math.cos(angle) || 1e-9, Math.sin(angle) || 1e-9];
  let [cx, cy] = [Math.floor(x), Math.floor(y)];
  const [stepX, stepY] = [Math.sign(dx), Math.sign(dy)];
  const [gapX, gapY] = [Math.abs(1 / dx), Math.abs(1 / dy)];
  let nextX = (dx > 0 ? cx + 1 - x : x - cx) * gapX;
  let nextY = (dy > 0 ? cy + 1 - y : y - cy) * gapY;
  for (;;) {
    const vertical = nextX < nextY;
    const depth = vertical ? nextX : nextY;
    if (vertical) {
      cx += stepX;
      nextX += gapX;
    } else {
      cy += stepY;
      nextY += gapY;
    }
    if (isWall(cx, cy)) {
      const along = vertical ? y + depth * dy : x + depth * dx;
      return { depth, vertical, offset: along - Math.floor(along) };
    }
  }
}

/** Whether a body this wide would touch a wall here. */
export const blocked = (x: number, y: number, r: number) =>
  isWall(x - r, y - r) || isWall(x + r, y - r) || isWall(x - r, y + r) || isWall(x + r, y + r);

/** Whether a body this wide can walk straight from one spot to another. */
function clear(from: Spot, to: Spot, r: number): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.1);
  for (let i = 1; i <= steps; i++) {
    if (blocked(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps, r)) return false;
  }
  return true;
}

const SIDE = MAP.length;
const cell = (s: Spot) => Math.floor(s.y) * SIDE + Math.floor(s.x);
const middle = (c: number): Spot => ({ x: (c % SIDE) + 0.5, y: Math.floor(c / SIDE) + 0.5 });

/** Steps from every cell to the target's cell, by breadth-first search. */
function distances(target: Spot): Map<number, number> {
  const steps = new Map([[cell(target), 0]]);
  for (const c of steps.keys()) {
    for (const next of [c + 1, c - 1, c + SIDE, c - SIDE]) {
      if (!steps.has(next) && !isWall(next % SIDE, Math.floor(next / SIDE))) steps.set(next, steps.get(c)! + 1);
    }
  }
  return steps;
}

/** Where to head next: straight for the target if the way is clear, or else as far along the route as a straight line goes. */
function waypoint(from: Spot, target: Spot, r: number, steps: Map<number, number>): Spot {
  if (clear(from, target, r)) return target;
  let at = cell(from);
  let best = middle(at);
  for (;;) {
    const next = [at + 1, at - 1, at + SIDE, at - SIDE].find((c) => steps.get(c) === steps.get(at)! - 1);
    if (next === undefined || !clear(from, middle(next), r)) return best;
    at = next;
    best = middle(at);
  }
}

const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export class Game {
  x = 1.5;
  y = 5.5;
  angle = 0;
  health = 100;
  ammo = MAX_AMMO;
  kills = 0;
  wave = 1;
  weapon = 0;
  reload = 0;
  hurt = 0;
  /** Frame of the firing animation, or -1 when the gun is ready. */
  shot = -1;
  enemies: Thing[] = [];
  pickups: Thing[] = [];
  private shotClock = 0;
  // What the autopilot is up to.
  private foe: Thing | null = null;
  private hold = 0;
  private retreating = false;
  private readonly drive = { forward: 0, turn: 0 };
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.spawn();
  }

  get phase(): Phase {
    return this.health <= 0 ? 'dead' : this.enemies.length === 0 ? 'clear' : 'playing';
  }

  private spawn() {
    const spots: [number, number][] = [];
    MAP.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        // The Python version can spawn an enemy next to the player. This leaves some breathing room.
        if (ch === '.' && Math.hypot(c + 0.5 - this.x, r + 0.5 - this.y) > 4) spots.push([c + 0.5, r + 0.5]);
      }),
    );
    const take = (kind: Kind): Thing => {
      const [x, y] = spots.splice(Math.floor(this.random() * spots.length), 1)[0];
      return { kind, x, y, health: kind in ENEMY ? ENEMY[kind as keyof typeof ENEMY].health : 1, flash: 0 };
    };
    const count = Math.min(4 + this.wave * 2, spots.length - 6);
    this.enemies = Array.from({ length: count }, (_, i) => take(this.wave > 1 && i % 3 === 0 ? 'stalker' : 'demon'));
    this.pickups = (this.wave % 2 ? (['health', 'ammo'] as const) : (['health', 'ammo', 'health', 'ammo'] as const)).map(take);
  }

  nextWave() {
    if (this.phase !== 'clear') return;
    this.wave++;
    this.spawn();
  }

  startReload() {
    if (this.reload === 0 && this.ammo < MAX_AMMO) this.reload = RELOAD_MS;
  }

  private walk(dx: number, dy: number, who: Spot, r: number) {
    if (!blocked(who.x + dx, who.y, r)) who.x += dx;
    if (!blocked(who.x, who.y + dy, r)) who.y += dy;
  }

  private sees(t: Spot): boolean {
    return Math.hypot(t.x - this.x, t.y - this.y) < castRay(this.x, this.y, this.angle + this.bearing(t)).depth;
  }

  update(dt: number, input: Input) {
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.phase === 'dead') return;

    this.angle = (this.angle + input.turn * TURN * dt + TAU) % TAU;
    const [cos, sin] = [Math.cos(this.angle), Math.sin(this.angle)];
    const step = (SPEED * dt) / Math.max(1, Math.hypot(input.forward, input.strafe));
    this.walk((input.forward * cos - input.strafe * sin) * step, (input.forward * sin + input.strafe * cos) * step, this, BODY);

    if (this.reload > 0 && (this.reload -= dt) <= 0) {
      this.reload = 0;
      this.ammo = MAX_AMMO;
    }
    if (this.shot >= 0 && (this.shotClock += dt) > WEAPONS[this.weapon].frame) {
      this.shotClock = 0;
      if (++this.shot >= WEAPON_FRAMES) this.shot = -1;
    }
    if (input.fire && this.shot < 0 && this.reload === 0) this.fire();

    const steps = distances(this);
    for (const e of this.enemies) {
      const r = width(e.kind);
      const { speed, damage } = ENEMY[e.kind as keyof typeof ENEMY];
      e.flash = Math.max(0, e.flash - dt);
      // The Python version walks enemies straight at the player. Here they go around corners.
      if (Math.hypot(this.x - e.x, this.y - e.y) > 0.8 || !this.sees(e)) {
        const to = waypoint(e, this, r, steps);
        const [dx, dy] = [to.x - e.x, to.y - e.y];
        const distance = Math.hypot(dx, dy);
        const pace = Math.min(speed * dt, distance) / (distance || 1);
        this.walk(dx * pace, dy * pace, e, r);
      } else {
        this.health = Math.max(0, this.health - (damage * dt) / 1000);
        this.hurt = 200;
      }
    }

    // Nudge enemies apart, so they don't walk inside each other.
    this.enemies.forEach((a, i) => {
      for (const b of this.enemies.slice(i + 1)) {
        const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y];
        const gap = Math.hypot(dx, dy);
        if (gap >= 0.55) continue;
        const push = ((0.55 - gap) * 0.003 * dt) / gap;
        this.walk(-dx * push, -dy * push, a, width(a.kind));
        this.walk(dx * push, dy * push, b, width(b.kind));
      }
    });

    this.pickups = this.pickups.filter((p) => {
      if (Math.hypot(this.x - p.x, this.y - p.y) >= 0.5) return true;
      if (p.kind === 'health' && this.health < 100) this.health = Math.min(100, this.health + 25);
      else if (p.kind === 'ammo' && this.ammo < MAX_AMMO) this.ammo = Math.min(MAX_AMMO, this.ammo + 10);
      else return true;
      return false;
    });
  }

  private fire() {
    if (this.ammo === 0) {
      this.startReload();
      return;
    }
    this.ammo--;
    this.shot = 0;
    this.shotClock = 0;
    const target = this.enemies
      .filter((e) => this.inSights(e))
      .sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    if (!target) return;
    target.health -= WEAPONS[this.weapon].damage;
    target.flash = 100;
    if (target.health <= 0) {
      this.enemies = this.enemies.filter((e) => e !== target);
      this.kills++;
    }
  }

  /** Angle from the crosshair to a point, from -π to π. */
  bearing(t: { x: number; y: number }): number {
    return wrap(Math.atan2(t.y - this.y, t.x - this.x) - this.angle);
  }

  private inSights(t: Thing): boolean {
    const off = this.bearing(t);
    const distance = Math.hypot(t.x - this.x, t.y - this.y);
    const { scale, ratio } = SPRITES[t.kind];
    return (
      Math.abs(off) < Math.PI / 3
      && Math.abs(Math.sin(off)) * distance < (scale * ratio) / 2
      && distance < castRay(this.x, this.y, this.angle + off).depth
    );
  }

  /** Plays the game by itself: take the shotgun, hunt down the nearest enemy, face it, shoot. */
  autopilot(dt = 16): Input {
    if (this.shot < 0) this.weapon = 1;
    const away = (e: Spot) => Math.hypot(e.x - this.x, e.y - this.y);
    const nearest = [...this.enemies].sort((a, b) => away(a) - away(b))[0];
    if (!nearest) return IDLE;
    // Stay with one enemy until it dies or another is clearly closer.
    if (!this.foe || !this.enemies.includes(this.foe) || away(nearest) < away(this.foe) - 1) this.foe = nearest;
    const foe = this.foe;
    const distance = away(foe);
    const seen = this.sees(foe);

    // An enemy at a corner slips in and out of view, so keep facing it for a moment before moving on.
    this.hold = seen ? 700 : Math.max(0, this.hold - dt);
    let forward = 0;
    let goal: Spot = foe;
    if (seen) {
      this.retreating = distance < (this.retreating ? 2.6 : 1.8);
      forward = this.retreating ? -0.8 : distance > 4 ? 0.5 : 0;
    } else if (this.hold === 0) {
      goal = waypoint(this, foe, BODY, distances(foe));
      forward = Math.abs(this.bearing(goal)) < 0.6 ? 0.55 : 0;
    }
    const off = this.bearing(goal);
    const ease = Math.min(1, dt / 80);
    this.drive.forward += (forward - this.drive.forward) * ease;
    this.drive.turn += (Math.max(-0.9, Math.min(0.9, off * 2.2)) - this.drive.turn) * ease;
    return { ...this.drive, strafe: 0, fire: seen && Math.abs(off) < 0.07 };
  }
}
