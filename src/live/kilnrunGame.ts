import type { Frame, Room } from './kilnrunReplay.ts';

/** One of nine moves (0 is standing still) and five ways to shoot (0 is holding fire), numbered as in Kilnrun. */
export type KilnrunInput = { move: number; shoot: number };
export type Phase = 'playing' | 'clear' | 'death' | 'timeout';
type Enemy = { id: number; kind: number; x: number; y: number; vx: number; vy: number; hp: number; r: number; wait: number; drawn: Point };
type Projectile = { x: number; y: number; vx: number; vy: number; life: number };
type Point = [number, number];

export const WIDTH = 15, HEIGHT = 9, TPS = 60;
export const CHASER = 0, TURRET = 1, CHARGER = 2;
const TICK_MS = 1000 / TPS;
const LIMIT = TPS * 60;
const PLAYER_RADIUS = .33;
const HP = [3, 4, 4], RADIUS = [.33, .38, .38];
const D = Math.SQRT1_2;
/**
 * How much of the way a drawn enemy gets to its real place each tick. Kilnrun's enemies steer tile by
 * tile and can turn on the spot, which looks like a twitch at 60 frames a second, so the drawing
 * follows them closely instead of copying every flick. The rules only ever use the real place.
 */
const FOLLOW = .25, FOLLOW_DASH = .45;
const MOVE: Point[] = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-D, -D], [D, -D], [-D, D], [D, D]];

/**
 * Kilnrun keeps its state in 32-bit floats and does some of its sums in 64 bits. Rounding in the same
 * places is what lets this version stay equal to the Python one to the last bit.
 */
const f = Math.fround;
const gap2 = (ax: number, ay: number, bx: number, by: number) => {
  const dx = f(ax - bx), dy = f(ay - by);
  return f(f(dx * dx) + f(dy * dy));
};

/** Which of the nine moves a pair of directions stands for. */
export const moveIndex = (x: number, y: number) => x && y ? 5 + (y > 0 ? 2 : 0) + (x > 0 ? 1 : 0) : y ? (y < 0 ? 1 : 2) : x ? (x < 0 ? 3 : 4) : 0;

/** A recorded run stores one character for every four ticks: move * 5 + shoot. */
export function recordedInput(actions: string, tick: number): KilnrunInput {
  const code = actions.charCodeAt(Math.floor(tick / 4)) - 48;
  return { move: Math.floor(code / 5), shoot: code % 5 };
}

/**
 * The rules of Kilnrun's Basic-Clear-v1, ported from Python. Nothing in a fight is random, so the
 * same room and the same actions always give the same run as the real game. The tests check that
 * tick by tick.
 */
export class KilnrunGame {
  phase: Phase = 'playing';
  tick = 0;
  readonly room: Room;
  private readonly solid = new Uint8Array(WIDTH * HEIGHT);
  private dist = new Int16Array(WIDTH * HEIGHT);
  private playerTile = -1;
  private player = { x: 7.5, y: 4.5, vx: 0, vy: 0, hp: 6, safe: 0, cool: 0 };
  private wake = 30;
  private enemies: Enemy[];
  private shots: Projectile[] = [];
  private bullets: Projectile[] = [];
  private accumulator = 0;
  /** Where everything was one tick ago, for drawing between ticks. */
  private before = new Map<object, Point>();

  constructor(room: Room) {
    this.room = room;
    for (const [x, y] of room.blocks) this.solid[y * WIDTH + x] = 1;
    this.enemies = room.enemies.map(([x, y, kind, wait], id) => ({ id, kind, x, y, vx: 0, vy: 0, hp: HP[kind], r: f(RADIUS[kind]), wait, drawn: [x, y] }));
  }

  /** An independent copy that carries on from exactly this moment. */
  clone(): KilnrunGame {
    const copy = new KilnrunGame(this.room);
    copy.phase = this.phase;
    copy.tick = this.tick;
    copy.dist = this.dist.slice();
    copy.playerTile = this.playerTile;
    copy.player = { ...this.player };
    copy.wake = this.wake;
    copy.enemies = this.enemies.map((e) => ({ ...e, drawn: [...e.drawn] }));
    copy.shots = this.shots.map((p) => ({ ...p }));
    copy.bullets = this.bullets.map((p) => ({ ...p }));
    return copy;
  }

  /** What to draw, `t` of the way from the tick before to this one. */
  view(t = this.phase === 'playing' ? Math.min(1, this.accumulator / TICK_MS) : 1): Frame {
    const between = (body: object, x: number, y: number): Point => {
      const [px, py] = this.before.get(body) ?? [x, y];
      return [px + (x - px) * t, py + (y - py) * t];
    };
    const at = (body: { x: number; y: number }) => between(body, body.x, body.y);
    const { hp, safe } = this.player;
    return {
      tick: this.tick,
      player: [...at(this.player), hp, safe],
      enemies: this.enemies.map((e) => ({ id: e.id, kind: e.kind, at: between(e, ...e.drawn), r: e.r, dash: e.kind === CHARGER ? [Math.sign(e.vx), Math.sign(e.vy)] : [0, 0] })),
      shots: this.shots.map(at),
      bullets: this.bullets.map(at),
    };
  }

  /** Everything that moves, in the order the Python exporter hashes it. */
  snapshot(): Float32Array {
    const p = this.player;
    return Float32Array.from([
      p.x, p.y, p.vx, p.vy, p.hp, p.safe, p.cool,
      ...this.enemies.flatMap((e) => [e.id, e.x, e.y, e.vx, e.vy, e.hp, e.wait]),
      ...[...this.shots, ...this.bullets].flatMap((b) => [b.x, b.y, b.vx, b.vy, b.life]),
    ]);
  }

  /** A body is treated as a square here, as in Kilnrun. The edges arrive already rounded. */
  private hits(left: number, top: number, right: number, bottom: number): boolean {
    for (let y = Math.trunc(top); y <= Math.min(Math.trunc(bottom), HEIGHT - 1); y++) {
      for (let x = Math.trunc(left); x <= Math.min(Math.trunc(right), WIDTH - 1); x++) {
        if (this.solid[y * WIDTH + x]) return true;
      }
    }
    return false;
  }

  private blocked(x: number, y: number, r: number): boolean {
    return x < r || y < r || x > WIDTH - r || y > HEIGHT - r || this.hits(x - r, y - r, x + r, y + r);
  }

  /** Enemies keep their radius as a 32-bit number, so their edges round differently. */
  private blockedEnemy(x: number, y: number, r: number): boolean {
    return x < r || y < r || x > WIDTH - r || y > HEIGHT - r || this.hits(f(x - r), f(y - r), f(x + r), f(y + r));
  }

  /** Steps to the player from every tile. */
  private flood(start: number): void {
    this.dist.fill(999);
    this.dist[start] = 0;
    const queue = [start];
    for (const cell of queue) {
      const x = cell % WIDTH;
      for (const next of [cell - WIDTH, cell + WIDTH, x > 0 ? cell - 1 : -1, x < WIDTH - 1 ? cell + 1 : -1]) {
        if (next < 0 || next >= WIDTH * HEIGHT || this.solid[next] || this.dist[next] !== 999) continue;
        this.dist[next] = this.dist[cell] + 1;
        queue.push(next);
      }
    }
  }

  /** Moves an enemy one axis at a time. True if something stopped it. */
  private slide(e: Enemy): boolean {
    const x = f(e.x + e.vx), y = f(e.y + e.vy);
    let hit = false;
    if (this.blockedEnemy(x, e.y, e.r)) hit = true; else e.x = x;
    if (this.blockedEnemy(e.x, y, e.r)) hit = true; else e.y = y;
    return hit;
  }

  /** One step along the shortest way to the player, tile by tile, and straight at them from the next tile. */
  private chase(e: Enemy, speed: number): void {
    const tx = Math.trunc(e.x), ty = Math.trunc(e.y);
    let gx = this.player.x, gy = this.player.y, best = this.dist[ty * WIDTH + tx];
    if (best > 1) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = tx + dx, ny = ty + dy;
        if (nx < 0 || nx >= WIDTH || ny < 0 || ny >= HEIGHT || this.dist[ny * WIDTH + nx] >= best) continue;
        best = this.dist[ny * WIDTH + nx];
        gx = nx + .5;
        gy = ny + .5;
      }
    }
    const dx = gx - e.x, dy = gy - e.y;
    const length = Math.max(1e-6, Math.sqrt(dx * dx + dy * dy));
    e.vx = f(speed * dx / length);
    e.vy = f(speed * dy / length);
    this.slide(e);
  }

  private think(e: Enemy): void {
    e.wait--;
    const dx = f(this.player.x - e.x), dy = f(this.player.y - e.y);
    if (e.kind === CHASER) this.chase(e, .045);
    else if (e.kind === TURRET) {
      if (e.wait > 0) return;
      const length = Math.max(1e-6, f(Math.sqrt(f(f(dx * dx) + f(dy * dy)))));
      this.bullets.push({ x: e.x, y: e.y, vx: f(.075 * (dx / length)), vy: f(.075 * (dy / length)), life: 150 });
      e.wait = 80;
    } else if (e.vx || e.vy) {
      // A charger in full dash only stops when it runs into something.
      if (this.slide(e)) {
        e.vx = e.vy = 0;
        e.wait = 50;
      }
    } else if (e.wait <= 0) {
      if (Math.abs(dy) < .5) e.vx = f(.13 * Math.sign(dx));
      else if (Math.abs(dx) < .5) e.vy = f(.13 * Math.sign(dy));
      else {
        this.chase(e, .02);
        e.vx = e.vy = 0;
      }
    }
  }

  /** Moves projectiles and drops the ones that are spent, filling gaps from the end as Kilnrun does. */
  private fly(list: Projectile[], spent: (p: Projectile) => boolean): void {
    for (let i = 0; i < list.length;) {
      if (!spent(list[i])) {
        i++;
        continue;
      }
      const last = list.pop()!;
      if (i < list.length) list[i] = last;
    }
  }

  /** Advance one tick, a sixtieth of a second. */
  advance({ move, shoot }: KilnrunInput): void {
    if (this.phase !== 'playing') return;
    const p = this.player;
    this.before.clear();
    for (const e of this.enemies) this.before.set(e, [...e.drawn]);
    for (const body of [p, ...this.shots, ...this.bullets]) this.before.set(body, [body.x, body.y]);
    this.tick++;
    if (p.safe > 0) p.safe--;
    if (p.cool > 0) p.cool--;
    if (this.wake > 0) this.wake--;

    p.vx = f(.7 * p.vx + .3 * f(.09) * MOVE[move][0]);
    p.vy = f(.7 * p.vy + .3 * f(.09) * MOVE[move][1]);
    const x = f(p.x + p.vx), y = f(p.y + p.vy);
    if (!this.blocked(x, p.y, PLAYER_RADIUS)) p.x = x;
    if (!this.blocked(p.x, y, PLAYER_RADIUS)) p.y = y;
    const tile = Math.trunc(p.y) * WIDTH + Math.trunc(p.x);
    if (tile !== this.playerTile) this.flood(this.playerTile = tile);

    if (shoot > 0 && p.cool === 0) {
      p.cool = 24;
      this.shots.push({ x: p.x, y: p.y, vx: f(.16 * MOVE[shoot][0] + .3 * p.vx), vy: f(.16 * MOVE[shoot][1] + .3 * p.vy), life: 42 });
    }

    let hurt = false;
    for (const e of this.enemies) {
      if (this.wake === 0) this.think(e);
      const follow = e.kind === CHARGER && (e.vx || e.vy) ? FOLLOW_DASH : FOLLOW;
      e.drawn = [e.drawn[0] + (e.x - e.drawn[0]) * follow, e.drawn[1] + (e.y - e.drawn[1]) * follow];
      if (gap2(e.x, e.y, p.x, p.y) < (e.r + PLAYER_RADIUS - .08) ** 2) hurt = true;
    }

    this.fly(this.shots, (s) => {
      if (--s.life <= 0) return true;
      const nx = f(s.x + s.vx), ny = f(s.y + s.vy);
      if (this.blocked(nx, s.y, .1) || this.blocked(s.x, ny, .1)) return true;
      s.x = nx;
      s.y = ny;
      const hit = this.enemies.find((e) => e.hp > 0 && gap2(e.x, e.y, s.x, s.y) < (e.r + .16) ** 2);
      if (hit) hit.hp--;
      return Boolean(hit);
    });
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    this.fly(this.bullets, (b) => {
      b.x = f(b.x + b.vx);
      b.y = f(b.y + b.vy);
      if (--b.life <= 0 || this.blocked(b.x, b.y, .1)) return true;
      if (gap2(b.x, b.y, p.x, p.y) >= .1764) return false;
      return hurt = true;
    });

    if (hurt && p.safe === 0) {
      p.hp--;
      p.safe = 60;
    }
    if (p.hp <= 0) this.phase = 'death';
    else if (!this.enemies.length) {
      this.bullets = [];
      this.phase = 'clear';
    } else if (this.tick >= LIMIT) this.phase = 'timeout';
  }

  /** Advance by wall-clock time. */
  step(dtMs: number, input: KilnrunInput): void {
    if (this.phase !== 'playing' || !Number.isFinite(dtMs) || dtMs <= 0) return;
    this.accumulator += Math.min(dtMs, 100);
    // Epsilon avoids losing a step to the rounding of common frame durations.
    while (this.accumulator + 1e-7 >= TICK_MS && this.phase === 'playing') {
      this.accumulator = Math.max(0, this.accumulator - TICK_MS);
      this.advance(input);
    }
  }
}
