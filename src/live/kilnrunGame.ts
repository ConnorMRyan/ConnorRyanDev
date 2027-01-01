import type { Frame, Replay } from './kilnrunReplay.ts';

export type KilnrunInput = { moveX: number; moveY: number; shootX: number; shootY: number };
type Phase = 'playing' | 'clear' | 'death' | 'timeout';
type Point = [number, number];
type Enemy = Frame['enemies'][number];
type Projectile = { x: number; y: number; vx: number; vy: number; life: number };

const PLAYER_RADIUS = 0.28;
const PROJECTILE_RADIUS = 0.10;
const FPS = 60;
const TICK_MS = 1000 / FPS;
const LIMIT = FPS * 60;
const DEAD_ZONE = 0.1;
const clampInput = (n: number) => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
const distance = (x: number, y: number, a: number, b: number) => Math.hypot(x - a, y - b);

/**
 * An independently written, simplified playable interpretation of the
 * recorded room. The replay supplies the initial map and actors only.
 * This browser game does not implement the Kilnrun benchmark protocol.
 */
export class KilnrunGame {
  phase: Phase = 'playing';
  private readonly width: number;
  private readonly height: number;
  private readonly solid: Uint8Array;
  private readonly player: Frame['player'];
  private enemies: Enemy[];
  private shots: Projectile[] = [];
  private bullets: Projectile[] = [];
  private tick = 0;
  private accumulator = 0;
  private cooldown = 0;

  /** Start fresh, or take over a recorded frame. The recording contains
   * projectile positions but not their velocities or firing timers, so these
   * transient systems intentionally reset on takeover.
   */
  constructor(replay: Replay, startFrame?: Frame) {
    const initial = startFrame ?? replay.runs[0].frames[0];
    this.width = replay.width;
    this.height = replay.height;
    this.solid = new Uint8Array(this.width * this.height);
    for (const [x, y] of replay.blocks) this.solid[y * this.width + x] = 1;
    this.tick = initial.tick;
    this.player = [...initial.player];
    this.enemies = initial.enemies.map(enemy => [...enemy]);
    if (this.player[2] === 0) this.phase = 'death';
    else if (this.enemies.length === 0) this.phase = 'clear';
    else if (this.tick >= LIMIT) this.phase = 'timeout';
  }

  /** Snapshot arrays are independent, so rendering cannot mutate the game. */
  get frame(): Frame {
    return {
      tick: this.tick,
      player: [...this.player],
      enemies: this.enemies.map(enemy => [...enemy]),
      shots: this.shots.map(p => [p.x, p.y]),
      bullets: this.bullets.map(p => [p.x, p.y]),
    };
  }

  private blocked(x: number, y: number, radius: number): boolean {
    if (x - radius < 0 || y - radius < 0 || x + radius > this.width || y + radius > this.height) return true;
    for (let row = Math.floor(y - radius); row <= Math.min(this.height - 1, Math.floor(y + radius)); row++) {
      for (let col = Math.floor(x - radius); col <= Math.min(this.width - 1, Math.floor(x + radius)); col++) {
        if (!this.solid[row * this.width + col]) continue;
        const nearX = Math.max(col, Math.min(col + 1, x));
        const nearY = Math.max(row, Math.min(row + 1, y));
        if (distance(x, y, nearX, nearY) < radius) return true;
      }
    }
    return false;
  }

  private move(x: number, y: number, dx: number, dy: number, radius: number): Point {
    if (!this.blocked(x + dx, y, radius)) x += dx;
    if (!this.blocked(x, y + dy, radius)) y += dy;
    return [x, y];
  }

  private tile(x: number, y: number): number {
    return Math.min(this.height - 1, Math.max(0, Math.floor(y))) * this.width
      + Math.min(this.width - 1, Math.max(0, Math.floor(x)));
  }

  private neighbours(cell: number): number[] {
    const row = Math.floor(cell / this.width), col = cell % this.width;
    const n: number[] = [];
    if (col > 0) n.push(cell - 1);
    if (col + 1 < this.width) n.push(cell + 1);
    if (row > 0) n.push(cell - this.width);
    if (row + 1 < this.height) n.push(cell + this.width);
    return n.filter(i => !this.solid[i]);
  }

  private flow(): Int16Array {
    const d = new Int16Array(this.width * this.height).fill(-1);
    const start = this.tile(this.player[0], this.player[1]);
    const queue = [start];
    d[start] = 0;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      for (const n of this.neighbours(cell)) {
        if (d[n] >= 0) continue;
        d[n] = d[cell] + 1;
        queue.push(n);
      }
    }
    return d;
  }

  private target(enemy: Enemy, flow: Int16Array): Point {
    const cell = this.tile(enemy[0], enemy[1]);
    const target = this.tile(this.player[0], this.player[1]);
    if (cell === target || flow[cell] < 0) return [this.player[0], this.player[1]];
    const next = this.neighbours(cell).find(n => flow[n] === flow[cell] - 1);
    if (next === undefined) return [this.player[0], this.player[1]];
    // Centre within the current corridor before turning through a doorway.
    const x = cell % this.width + .5, y = Math.floor(cell / this.width) + .5;
    const nx = next % this.width + .5, ny = Math.floor(next / this.width) + .5;
    if (nx !== x && Math.abs(enemy[1] - y) > .05) return [enemy[0], y];
    if (ny !== y && Math.abs(enemy[0] - x) > .05) return [x, enemy[1]];
    return [nx, ny];
  }

  private fire(x: number, y: number, dx: number, dy: number, speed: number): Projectile {
    const scale = speed / Math.hypot(dx, dy);
    return { x, y, vx: dx * scale, vy: dy * scale, life: 80 };
  }

  private hurt(): void {
    if (this.player[4] > 0) return;
    this.player[2] = Math.max(0, this.player[2] - 1);
    this.player[4] = 55;
  }

  private updateProjectiles(projectiles: Projectile[], hostile: boolean): Projectile[] {
    return projectiles.filter(p => {
      if (--p.life <= 0) return false;
      p.x += p.vx;
      p.y += p.vy;
      if (this.blocked(p.x, p.y, PROJECTILE_RADIUS)) return false;
      if (hostile) {
        if (distance(p.x, p.y, this.player[0], this.player[1]) < PLAYER_RADIUS + PROJECTILE_RADIUS) {
          this.hurt();
          return false;
        }
      } else {
        const hit = this.enemies.find(e => e[3] > 0 && distance(p.x, p.y, e[0], e[1]) < e[4] + PROJECTILE_RADIUS);
        if (hit) {
          hit[3] = Math.max(0, hit[3] - 1);
          return false;
        }
      }
      return true;
    });
  }

  private fixedStep(input: KilnrunInput): void {
    this.tick++;
    if (this.cooldown > 0) this.cooldown--;
    if (this.player[4] > 0) this.player[4]--;

    const mx = clampInput(input.moveX), my = clampInput(input.moveY);
    const scale = 0.075 / Math.max(1, Math.hypot(mx, my));
    [this.player[0], this.player[1]] = this.move(this.player[0], this.player[1], mx * scale, my * scale, PLAYER_RADIUS);
    const ax = clampInput(input.shootX), ay = clampInput(input.shootY);
    if (this.cooldown === 0 && Math.max(Math.abs(ax), Math.abs(ay)) > DEAD_ZONE) {
      const horizontal = Math.abs(ax) >= Math.abs(ay);
      this.shots.push(this.fire(this.player[0], this.player[1], horizontal ? Math.sign(ax) : 0, horizontal ? 0 : Math.sign(ay), .18));
      this.cooldown = 14;
    }

    this.shots = this.updateProjectiles(this.shots, false);
    this.enemies = this.enemies.filter(e => e[3] > 0);
    const flow = this.flow();
    this.enemies.forEach((enemy, index) => {
      const [x, y, kind, , radius] = enemy;
      const dx = this.player[0] - x, dy = this.player[1] - y;
      if (kind === 1) {
        if ((this.tick + index * 13) % 85 === 0 && Math.hypot(dx, dy) > .01) {
          this.bullets.push(this.fire(x, y, dx, dy, .12));
        }
      } else {
        const [tx, ty] = this.target(enemy, flow);
        const len = distance(tx, ty, x, y);
        if (len > .001) {
          // Chargers periodically move faster; they still follow the open corridor.
          const charge = kind === 2 && (this.tick + index * 23) % 155 < 28;
          const pace = Math.min(len, charge ? .072 : kind === 2 ? .032 : .026);
          [enemy[0], enemy[1]] = this.move(x, y, (tx - x) * pace / len, (ty - y) * pace / len, radius);
        }
      }
      if (distance(enemy[0], enemy[1], this.player[0], this.player[1]) < PLAYER_RADIUS + radius) this.hurt();
    });
    this.bullets = this.updateProjectiles(this.bullets, true);

    if (this.player[2] === 0) this.phase = 'death';
    else if (this.enemies.length === 0) this.phase = 'clear';
    else if (this.tick >= LIMIT) this.phase = 'timeout';
  }

  /** Advance by bounded wall-clock time, using a deterministic 60 Hz step. */
  step(dtMs: number, input: KilnrunInput): void {
    if (this.phase !== 'playing' || !Number.isFinite(dtMs) || dtMs <= 0) return;
    this.accumulator += Math.min(dtMs, 100);
    // Epsilon avoids losing a step to the rounding of common frame durations.
    while (this.accumulator + 1e-7 >= TICK_MS && this.phase === 'playing') {
      this.accumulator = Math.max(0, this.accumulator - TICK_MS);
      this.fixedStep(input);
    }
  }
}
