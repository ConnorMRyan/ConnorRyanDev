/** DOOOM's rules, ported from main.py. Drawing lives in render.ts, so the game can run without a screen. */
import { LEVELS } from './maps.ts';

type Rows = string[];
export const isWall = (map: Rows, x: number, y: number) => map[Math.floor(y)]?.[Math.floor(x)] !== '.';

/**
 * The pistol is exact and never runs out of spare bullets. The shotgun throws a fan of pellets, so it only
 * kills in one shot up close, and its shells have to be found.
 */
export const WEAPONS = [
  { name: 'Pistol', frame: 80, magazine: 12, reload: 1000, pellets: [0] },
  { name: 'Shotgun', frame: 150, magazine: 6, reload: 1500, pellets: [-0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12] },
] as const;
export const WEAPON_FRAMES = 5;
const SPARE_SHELLS = 12;
const SHELLS_IN_BOX = 8;
const SPEED = 0.004;
const TURN = 0.002;
const TAU = Math.PI * 2;

export type Kind = 'demon' | 'stalker' | 'spitter' | 'fireball' | 'health' | 'ammo';
export type SoundName =
  | 'pistol' | 'shotgun' | 'reload' | 'step' | 'growl' | 'spit' | 'hit' | 'death' | 'hurt' | 'pickup' | 'clear' | 'dead';
/** A sound to play. `pan` runs from -1 on the left to 1 on the right. */
export interface Heard {
  name: SoundName;
  pan: number;
  gain: number;
}

const ENEMY = {
  demon: { health: 3, speed: 0.001, damage: 10 },
  stalker: { health: 1, speed: 0.002, damage: 20 },
  spitter: { health: 2, speed: 0.0008, damage: 12 },
};
/** How often a spitter spits. It glows for the last half second as a warning. */
const SPIT_MS = 2400;
export const SPIT_GLOW = SPIT_MS - 500;
const SPIT_RANGE = 8;
const FIREBALL_SPEED = 0.0032;
/** Half-width of each sprite in map units, for aiming. */
export const SPRITES: Record<Kind, { scale: number; shift: number; ratio: number }> = {
  demon: { scale: 0.7, shift: 0.27, ratio: 0.8 },
  stalker: { scale: 0.5, shift: 0.5, ratio: 0.8 },
  spitter: { scale: 0.65, shift: 0.3, ratio: 0.8 },
  fireball: { scale: 0.25, shift: 0.3, ratio: 1 },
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
  /** Milliseconds a spitter has spent getting ready to spit. */
  charge: number;
  /** Milliseconds until an enemy growls again. */
  quiet: number;
  /** Direction of a fireball. */
  angle: number;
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
export function castRay(map: Rows, x: number, y: number, angle: number) {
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
    if (isWall(map, cx, cy)) {
      const along = vertical ? y + depth * dy : x + depth * dx;
      return { depth, vertical, offset: along - Math.floor(along) };
    }
  }
}

/** Whether a body this wide would touch a wall here. */
export const blocked = (map: Rows, x: number, y: number, r: number) =>
  isWall(map, x - r, y - r) || isWall(map, x + r, y - r) || isWall(map, x - r, y + r) || isWall(map, x + r, y + r);

/** Whether a body this wide can walk straight from one spot to another. */
function clear(map: Rows, from: Spot, to: Spot, r: number): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.1);
  for (let i = 1; i <= steps; i++) {
    if (blocked(map, from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps, r)) return false;
  }
  return true;
}

const SIDE = LEVELS[0].rows.length;
const cell = (s: Spot) => Math.floor(s.y) * SIDE + Math.floor(s.x);
const middle = (c: number): Spot => ({ x: (c % SIDE) + 0.5, y: Math.floor(c / SIDE) + 0.5 });

/** Steps from every cell to the target's cell, by breadth-first search. */
export function distances(map: Rows, target: Spot): Map<number, number> {
  const steps = new Map([[cell(target), 0]]);
  for (const c of steps.keys()) {
    for (const next of [c + 1, c - 1, c + SIDE, c - SIDE]) {
      if (!steps.has(next) && !isWall(map, next % SIDE, Math.floor(next / SIDE))) steps.set(next, steps.get(c)! + 1);
    }
  }
  return steps;
}

/** Where to head next: straight for the target if the way is clear, or else as far along the route as a straight line goes. */
function waypoint(map: Rows, from: Spot, target: Spot, r: number, steps: Map<number, number>): Spot {
  if (clear(map, from, target, r)) return target;
  let at = cell(from);
  let best = middle(at);
  for (;;) {
    const next = [at + 1, at - 1, at + SIDE, at - SIDE].find((c) => steps.get(c) === steps.get(at)! - 1);
    if (next === undefined || !clear(map, from, middle(next), r)) return best;
    at = next;
    best = middle(at);
  }
}

const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export class Game {
  x = 0;
  y = 0;
  angle = 0;
  health = 100;
  /** Bullets and shells in each gun. */
  loaded: number[] = WEAPONS.map((w) => w.magazine);
  /** Spare shells for the shotgun. */
  shells = SPARE_SHELLS;
  kills = 0;
  wave = 1;
  weapon = 0;
  reload = 0;
  hurt = 0;
  /** Direction on the map that the last hit came from. */
  hurtFrom = 0;
  /** Frame of the firing animation, or -1 when the gun is ready. */
  shot = -1;
  enemies: Thing[] = [];
  pickups: Thing[] = [];
  fireballs: Thing[] = [];
  /** What could be heard during the last update. */
  heard: Heard[] = [];
  private shotClock = 0;
  private walked = 0;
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

  get level() {
    return LEVELS[(this.wave - 1) % LEVELS.length];
  }

  get map(): Rows {
    return this.level.rows;
  }

  get ammo(): number {
    return this.loaded[this.weapon];
  }

  private spawn() {
    [this.x, this.y] = this.level.start;
    this.angle = 0;
    this.fireballs = [];
    const spots: [number, number][] = [];
    this.map.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        // Leave the player some breathing room.
        if (ch === '.' && Math.hypot(c + 0.5 - this.x, r + 0.5 - this.y) > 4) spots.push([c + 0.5, r + 0.5]);
      }),
    );
    const take = (kind: Kind): Thing => {
      const [x, y] = spots.splice(Math.floor(this.random() * spots.length), 1)[0];
      const health = kind in ENEMY ? ENEMY[kind as keyof typeof ENEMY].health : 1;
      return { kind, x, y, health, flash: 0, charge: 0, quiet: 1000 + this.random() * 6000, angle: 0 };
    };
    const count = Math.min(4 + this.wave * 2, spots.length - 6);
    const kind = (i: number): Kind =>
      this.wave > 1 && i % 3 === 0 ? 'stalker' : this.wave > 2 && i % 4 === 1 ? 'spitter' : 'demon';
    this.enemies = Array.from({ length: count }, (_, i) => take(kind(i)));
    this.pickups = (this.wave % 2 ? (['health', 'ammo'] as const) : (['health', 'ammo', 'health', 'ammo'] as const)).map(take);
  }

  nextWave() {
    if (this.phase !== 'clear') return;
    this.wave++;
    this.spawn();
  }

  startReload() {
    const { magazine, reload } = WEAPONS[this.weapon];
    if (this.reload === 0 && this.ammo < magazine && (this.weapon === 0 || this.shells > 0)) this.reload = reload;
  }

  /** Changes guns, unless one is still firing. Putting a gun away cancels its reload. */
  swap(weapon: number) {
    if (this.shot >= 0 || weapon === this.weapon) return;
    this.weapon = weapon;
    this.reload = 0;
  }

  private walk(dx: number, dy: number, who: Spot, r: number) {
    if (!blocked(this.map, who.x + dx, who.y, r)) who.x += dx;
    if (!blocked(this.map, who.x, who.y + dy, r)) who.y += dy;
  }

  private away(t: Spot): number {
    return Math.hypot(t.x - this.x, t.y - this.y);
  }

  sees(t: Spot): boolean {
    return this.away(t) < castRay(this.map, this.x, this.y, this.angle + this.bearing(t)).depth;
  }

  private hear(name: SoundName, from?: Spot) {
    this.heard.push(from ? { name, pan: Math.sin(this.bearing(from)), gain: 1 / (1 + this.away(from) * 0.35) } : { name, pan: 0, gain: 1 });
  }

  private damage(amount: number, from: Spot) {
    // Bites land on every frame, so only make a noise when the last one has faded.
    if (this.hurt < 20) this.hear('hurt', from);
    this.health = Math.max(0, this.health - amount);
    this.hurt = 200;
    this.hurtFrom = Math.atan2(from.y - this.y, from.x - this.x);
    if (this.health === 0) this.hear('dead');
  }

  update(dt: number, input: Input) {
    this.heard = [];
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.phase === 'dead') return;

    this.angle = (this.angle + input.turn * TURN * dt + TAU) % TAU;
    const [cos, sin] = [Math.cos(this.angle), Math.sin(this.angle)];
    const step = (SPEED * dt) / Math.max(1, Math.hypot(input.forward, input.strafe));
    const was = { x: this.x, y: this.y };
    this.walk((input.forward * cos - input.strafe * sin) * step, (input.forward * sin + input.strafe * cos) * step, this, BODY);
    this.walked += this.away(was);
    if (this.walked > 1.3) {
      this.walked = 0;
      this.hear('step');
    }

    if (this.reload > 0) {
      if (this.reload === WEAPONS[this.weapon].reload) this.hear('reload');
      this.reload = Math.max(0, this.reload - dt);
      if (this.reload === 0) this.load();
    }
    if (this.shot >= 0 && (this.shotClock += dt) > WEAPONS[this.weapon].frame) {
      this.shotClock = 0;
      if (++this.shot >= WEAPON_FRAMES) this.shot = -1;
    }
    const fighting = this.enemies.length > 0;
    if (input.fire && this.shot < 0 && this.reload === 0) this.fire();

    const steps = distances(this.map, this);
    for (const e of this.enemies) this.think(e, dt, steps);
    this.fly(dt);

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
      if (this.away(p) >= 0.5) return true;
      if (p.kind === 'health' && this.health < 100) this.health = Math.min(100, this.health + 25);
      else if (p.kind === 'ammo') this.shells += SHELLS_IN_BOX;
      else return true;
      this.hear('pickup');
      return false;
    });
    if (fighting && this.phase === 'clear') this.hear('clear');
  }

  private load() {
    const room = WEAPONS[this.weapon].magazine - this.ammo;
    const taken = this.weapon === 0 ? room : Math.min(room, this.shells);
    this.loaded[this.weapon] += taken;
    if (this.weapon !== 0) this.shells -= taken;
  }

  private think(e: Thing, dt: number, steps: Map<number, number>) {
    const r = width(e.kind);
    const { speed, damage } = ENEMY[e.kind as keyof typeof ENEMY];
    const distance = this.away(e);
    const seen = this.sees(e);
    e.flash = Math.max(0, e.flash - dt);
    if ((e.quiet -= dt) <= 0) {
      e.quiet = 4000 + this.random() * 6000;
      this.hear('growl', e);
    }
    if (e.kind === 'spitter') {
      e.charge = seen && distance < SPIT_RANGE ? e.charge + dt : 0;
      if (e.charge >= SPIT_MS) {
        e.charge = 0;
        this.fireballs.push({ ...e, kind: 'fireball', flash: 0, angle: Math.atan2(this.y - e.y, this.x - e.x) });
        this.hear('spit', e);
      }
      if (seen && distance < 4) return;
    } else if (seen && distance <= 0.8) {
      this.damage((damage * dt) / 1000, e);
      return;
    }
    const to = waypoint(this.map, e, this, r, steps);
    const [dx, dy] = [to.x - e.x, to.y - e.y];
    const left = Math.hypot(dx, dy);
    const pace = Math.min(speed * dt, left) / (left || 1);
    this.walk(dx * pace, dy * pace, e, r);
  }

  private fly(dt: number) {
    this.fireballs = this.fireballs.filter((f) => {
      f.x += Math.cos(f.angle) * FIREBALL_SPEED * dt;
      f.y += Math.sin(f.angle) * FIREBALL_SPEED * dt;
      if (this.away(f) < 0.35) {
        this.damage(ENEMY.spitter.damage, { x: f.x - Math.cos(f.angle), y: f.y - Math.sin(f.angle) });
        return false;
      }
      return !isWall(this.map, f.x, f.y);
    });
  }

  private fire() {
    if (this.ammo === 0) {
      this.startReload();
      if (this.reload === 0) this.swap(0);
      return;
    }
    this.loaded[this.weapon]--;
    this.shot = 0;
    this.shotClock = 0;
    this.hear(this.weapon ? 'shotgun' : 'pistol');
    // Every pellet goes to the nearest enemy in its path.
    const near = [...this.enemies].sort((a, b) => this.away(a) - this.away(b));
    for (const pellet of WEAPONS[this.weapon].pellets) {
      const target = near.find((e) => e.health > 0 && this.inSights(e, pellet));
      if (!target) continue;
      target.health--;
      target.flash = 100;
      if (target.health <= 0) this.kills++;
    }
    for (const e of near) if (e.flash === 100) this.hear(e.health > 0 ? 'hit' : 'death', e);
    this.enemies = this.enemies.filter((e) => e.health > 0);
  }

  /** Angle from the crosshair to a point, from -π to π. */
  bearing(t: { x: number; y: number }): number {
    return wrap(Math.atan2(t.y - this.y, t.x - this.x) - this.angle);
  }

  private inSights(t: Thing, pellet: number): boolean {
    const bearing = this.bearing(t);
    const off = wrap(bearing - pellet);
    const distance = this.away(t);
    const { scale, ratio } = SPRITES[t.kind];
    return (
      Math.abs(off) < Math.PI / 3
      && Math.abs(Math.sin(off)) * distance < (scale * ratio) / 2
      && distance < castRay(this.map, this.x, this.y, this.angle + bearing).depth
    );
  }

  /** Plays the game by itself: hunt down the nearest enemy, face it, and shoot it with whichever gun suits the distance. */
  autopilot(dt = 16): Input {
    const nearest = [...this.enemies].sort((a, b) => this.away(a) - this.away(b))[0];
    if (!nearest) return IDLE;
    // Stay with one enemy until it dies or another is clearly closer.
    if (!this.foe || !this.enemies.includes(this.foe) || this.away(nearest) < this.away(this.foe) - 1) this.foe = nearest;
    const foe = this.foe;
    const distance = this.away(foe);
    const seen = this.sees(foe);
    if (this.reload === 0) this.swap(distance < 4.5 && this.loaded[1] + this.shells > 0 ? 1 : 0);

    // An enemy at a corner slips in and out of view, so keep facing it for a moment before moving on.
    this.hold = seen ? 700 : Math.max(0, this.hold - dt);
    let forward = 0;
    let goal: Spot = foe;
    if (seen) {
      this.retreating = distance < (this.retreating ? 2.6 : 1.8);
      forward = this.retreating ? -0.8 : distance > 4 ? 0.5 : 0;
    } else if (this.hold === 0) {
      goal = waypoint(this.map, this, foe, BODY, distances(this.map, foe));
      forward = Math.abs(this.bearing(goal)) < 0.6 ? 0.55 : 0;
    }
    const off = this.bearing(goal);
    // Sidestep a fireball that is on its way.
    const strafe = this.fireballs.some((f) => this.away(f) < 3) ? 1 : 0;
    const ease = Math.min(1, dt / 80);
    this.drive.forward += (forward - this.drive.forward) * ease;
    this.drive.turn += (Math.max(-0.9, Math.min(0.9, off * 2.2)) - this.drive.turn) * ease;
    return { ...this.drive, strafe, fire: seen && Math.abs(off) < Math.min(0.07, 0.24 / distance) };
  }
}
