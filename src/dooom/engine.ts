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

  private walk(dx: number, dy: number, who: { x: number; y: number }) {
    if (!isWall(who.x + dx, who.y)) who.x += dx;
    if (!isWall(who.x, who.y + dy)) who.y += dy;
  }

  update(dt: number, input: Input) {
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.phase === 'dead') return;

    this.angle = (this.angle + input.turn * TURN * dt + TAU) % TAU;
    const [cos, sin] = [Math.cos(this.angle), Math.sin(this.angle)];
    const step = (SPEED * dt) / Math.max(1, Math.hypot(input.forward, input.strafe));
    this.walk((input.forward * cos - input.strafe * sin) * step, (input.forward * sin + input.strafe * cos) * step, this);

    if (this.reload > 0 && (this.reload -= dt) <= 0) {
      this.reload = 0;
      this.ammo = MAX_AMMO;
    }
    if (this.shot >= 0 && (this.shotClock += dt) > WEAPONS[this.weapon].frame) {
      this.shotClock = 0;
      if (++this.shot >= WEAPON_FRAMES) this.shot = -1;
    }
    if (input.fire && this.shot < 0 && this.reload === 0) this.fire();

    for (const e of this.enemies) {
      const { speed, damage } = ENEMY[e.kind as keyof typeof ENEMY];
      e.flash = Math.max(0, e.flash - dt);
      const [dx, dy] = [this.x - e.x, this.y - e.y];
      const distance = Math.hypot(dx, dy);
      if (distance > 0.8) {
        this.walk((dx / distance) * speed * dt, (dy / distance) * speed * dt, e);
      } else {
        this.health = Math.max(0, this.health - (damage * dt) / 1000);
        this.hurt = 200;
      }
    }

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

  /** Plays the game by itself: take the shotgun, walk to the nearest enemy, face it, shoot. */
  autopilot(): Input {
    if (this.shot < 0) this.weapon = 1;
    const near = (list: Thing[]) =>
      [...list].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    const enemy = near(this.enemies);
    if (!enemy) return IDLE;
    const distance = Math.hypot(enemy.x - this.x, enemy.y - this.y);
    const seen = distance < castRay(this.x, this.y, this.angle + this.bearing(enemy)).depth;
    // Nearby enemies get faced even through a corner, or the view flickers between them and the path.
    const engage = seen || distance < 1.3;
    const goal = engage ? enemy : this.stepToward(enemy);
    const off = this.bearing(goal);
    return {
      forward: engage ? (distance < 2.4 ? -0.8 : distance > 4 ? 0.5 : 0) : Math.abs(off) < 0.6 ? 0.55 : 0,
      strafe: 0,
      turn: Math.max(-0.9, Math.min(0.9, off * 2.2)),
      fire: seen && Math.abs(off) < 0.07,
    };
  }

  /** Breadth-first search for the next cell on the way to a target. */
  private stepToward(t: { x: number; y: number }): { x: number; y: number } {
    const key = (x: number, y: number) => y * MAP.length + x;
    const from = [Math.floor(t.x), Math.floor(t.y)];
    const [px, py] = [Math.floor(this.x), Math.floor(this.y)];
    const seen = new Set([key(from[0], from[1])]);
    const queue = [from];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx === px && ny === py) return { x: x + 0.5, y: y + 0.5 };
        if (isWall(nx, ny) || seen.has(key(nx, ny))) continue;
        seen.add(key(nx, ny));
        queue.push([nx, ny]);
      }
    }
    return t;
  }
}
