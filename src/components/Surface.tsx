import { useEffect, useRef, type PointerEvent } from 'react';
import { BUDGET, Race, RACERS, type Landscape, type Point } from '../live/optimizers';
import { useCanvasSize, useLoop } from '../live/useLoop';

/** Mesh detail, finest first. A slow device drops to the next one. */
const GRIDS = [64, 44, 32];
const TILT = 0.92;
const HEIGHT = 0.42;
const LOW = [17, 24, 43];
const MIDDLE = [31, 95, 214];
const HIGH = [176, 203, 255];

interface Props {
  land: Landscape;
  /** Whether the surface turns by itself and starts new races. */
  auto: boolean;
  hidden?: ReadonlySet<string>;
  /** Change this number to run the last race again from the same spot. */
  again?: number;
  /** Called a few times a second while a race runs. */
  onProgress?: (race: Race) => void;
}

interface Mesh {
  grid: number;
  heights: Float32Array;
  colors: string[];
  height: (x: number, y: number) => number;
}

function buildMesh({ f, range: [lo, hi] }: Landscape, GRID: number): Mesh {
  const values = new Float32Array((GRID + 1) ** 2);
  for (let i = 0; i < values.length; i++) {
    const x = lo + ((i % (GRID + 1)) / GRID) * (hi - lo);
    const y = lo + (Math.floor(i / (GRID + 1)) / GRID) * (hi - lo);
    values[i] = f(x, y);
  }
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  // Steep functions get a gentler curve, or everything but the peaks looks flat.
  const middle = [...values].sort((a, b) => a - b)[values.length >> 1];
  const power = Math.min(1, Math.max(0.3, Math.log(0.45) / Math.log(Math.max(1e-6, (middle - min) / span))));
  const scale = (v: number) => Math.min(1, Math.max(0, (v - min) / span)) ** power;
  const heights = values.map(scale);
  const colors: string[] = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const i = r * (GRID + 1) + c;
      const h = (heights[i] + heights[i + 1] + heights[i + GRID + 1] + heights[i + GRID + 2]) / 4;
      const slope = (heights[i + 1] - heights[i] + heights[i] - heights[i + GRID + 1]) * 2.2;
      const [a, b, t] = h < 0.5 ? [LOW, MIDDLE, h * 2] : [MIDDLE, HIGH, h * 2 - 1];
      colors.push(`rgb(${a.map((v, k) => Math.round(Math.min(255, Math.max(0, (v + (b[k] - v) * t) * (1 + slope))))).join(' ')})`);
    }
  }
  return { grid: GRID, heights, colors, height: (x, y) => scale(f(x, y)) };
}

/** A function drawn as a landscape, with optimizers racing down it. Drag to turn it, press to drop them. */
export default function Surface({ land, auto, hidden, again, onProgress }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mesh = useRef<Mesh | null>(null);
  const race = useRef<Race | null>(null);
  const level = useRef(0);
  const slow = useRef(0);
  const turn = useRef(0.7);
  const drag = useRef<{ x: number; moved: number } | null>(null);
  const clock = useRef({ rest: 0, tell: 0 });
  /** A race the visitor started stays on screen. Only the page's own races make way for a new one. */
  const keep = useRef(false);

  const width = land.range[1] - land.range[0];

  function drop(at?: Point) {
    const edge = 0.1;
    const spot = () => land.range[0] + width * (edge + Math.random() * (1 - 2 * edge));
    keep.current = at !== undefined;
    race.current = new Race(land, at ?? [spot(), spot()]);
    clock.current = { rest: 0, tell: 0 };
  }

  function camera() {
    const { width: w, height: h } = canvas.current!;
    const size = Math.min(w * 0.76, h * 0.98);
    const [cos, sin] = [Math.cos(turn.current), Math.sin(turn.current)];
    return (u: number, v: number, z: number): [number, number, number] => {
      const x = (u - 0.5) * cos - (v - 0.5) * sin;
      const y = (u - 0.5) * sin + (v - 0.5) * cos;
      const near = 1 / (1.9 - y * 0.55);
      return [w / 2 + x * size * near * 1.75, h * 0.53 + (y * TILT * 0.62 - (z - 0.35) * HEIGHT) * size * near * 1.75, y];
    };
  }

  function draw() {
    const el = canvas.current;
    if (!el || !mesh.current) return;
    const g = el.getContext('2d')!;
    const { grid: GRID, heights, colors, height } = mesh.current;
    const project = camera();
    g.clearRect(0, 0, el.width, el.height);
    const points: [number, number][] = [];
    for (let r = 0; r <= GRID; r++) {
      for (let c = 0; c <= GRID; c++) {
        const [x, y] = project(c / GRID, r / GRID, heights[r * (GRID + 1) + c]);
        points.push([x, y]);
      }
    }
    // Painter's algorithm: walk the grid from the far corner to the near one.
    const [cos, sin] = [Math.cos(turn.current), Math.sin(turn.current)];
    const order = (k: number, forward: boolean) => (forward ? k : GRID - 1 - k);
    const rowsOutside = Math.abs(cos) > Math.abs(sin);
    for (let m = 0; m < GRID; m++) {
      for (let n = 0; n < GRID; n++) {
        const r = order(rowsOutside ? m : n, cos > 0);
        const c = order(rowsOutside ? n : m, sin > 0);
        const i = r * (GRID + 1) + c;
        g.fillStyle = colors[r * GRID + c];
        g.beginPath();
        // Each patch spills a pixel under the next one drawn, which hides the seams between them.
        const corners = [points[i], points[i + 1], points[i + GRID + 2], points[i + GRID + 1]];
        const mx = (corners[0][0] + corners[2][0]) / 2;
        const my = (corners[0][1] + corners[2][1]) / 2;
        for (const [x, y] of corners) g.lineTo(x + Math.sign(x - mx) * 0.8, y + Math.sign(y - my) * 0.8);
        g.fill();
      }
    }

    const lo = land.range[0];
    const place = ([x, y]: Point) => {
      const u = Math.min(1, Math.max(0, (x - lo) / width));
      const v = Math.min(1, Math.max(0, (y - lo) / width));
      return project(u, v, height(lo + u * width, lo + v * width) + 0.02);
    };
    const unit = el.width / el.clientWidth;
    g.lineJoin = 'round';
    for (const { id, color, path } of race.current?.runners ?? []) {
      if (hidden?.has(id)) continue;
      g.beginPath();
      path.forEach((p, i) => (i ? g.lineTo : g.moveTo).apply(g, place(p).slice(0, 2) as [number, number]));
      g.strokeStyle = color;
      g.lineWidth = 2 * unit;
      g.stroke();
    }
    for (const { id, color, path } of race.current?.runners ?? []) {
      if (hidden?.has(id)) continue;
      const [x, y] = place(path[path.length - 1]);
      g.beginPath();
      g.arc(x, y, 6.5 * unit, 0, Math.PI * 2);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = '#11182b';
      g.lineWidth = 2 * unit;
      g.stroke();
    }
  }

  function detail(next: number) {
    level.current = next;
    mesh.current = buildMesh(land, GRIDS[next]);
  }

  useEffect(() => {
    detail(level.current);
    drop();
    if (!auto) race.current!.advance(BUDGET);
    onProgress?.(race.current!);
    draw();
  }, [land]);
  useEffect(() => {
    if (again) drop(race.current!.start);
  }, [again]);
  useEffect(draw, [hidden]);
  useCanvasSize(canvas, draw);

  useLoop(canvas, (dt) => {
    // Ten slow frames in a row mean this device can't keep up.
    slow.current = dt > 30 ? slow.current + 1 : 0;
    if (slow.current > 10 && level.current < GRIDS.length - 1) {
      slow.current = 0;
      detail(level.current + 1);
    }
    const r = race.current!;
    const c = clock.current;
    const running = !r.done;
    if (auto && !drag.current) turn.current += dt * 0.00013;
    if (running) {
      r.advance(Math.max(1, Math.round(dt * 0.13 * (0.35 + r.used / 250))));
      c.tell += dt;
      if (c.tell > 120 || r.done) {
        c.tell = 0;
        onProgress?.(r);
      }
    } else if (auto && !keep.current && (c.rest += dt) > 3500) {
      drop();
    }
    if (running || auto || drag.current) draw();
  });

  /** The surface point drawn nearest to the pointer, preferring the near side. */
  function pick(e: PointerEvent): Point {
    const el = canvas.current!;
    const box = el.getBoundingClientRect();
    const [px, py] = [((e.clientX - box.left) / box.width) * el.width, ((e.clientY - box.top) / box.height) * el.height];
    const { grid: GRID, heights } = mesh.current!;
    const project = camera();
    let best: Point = [0.5, 0.5];
    let low = Infinity;
    for (let r = 0; r <= GRID; r++) {
      for (let c = 0; c <= GRID; c++) {
        const [x, y, depth] = project(c / GRID, r / GRID, heights[r * (GRID + 1) + c]);
        const miss = Math.hypot(x - px, y - py) - depth * el.width * 0.02;
        if (miss < low) [low, best] = [miss, [c / GRID, r / GRID]];
      }
    }
    return [land.range[0] + best[0] * width, land.range[0] + best[1] * width];
  }

  return (
    <canvas
      ref={canvas}
      className="surface"
      role="img"
      aria-label={`The ${land.name} function as a landscape, with ${RACERS.length} optimizers looking for its lowest point.`}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, moved: 0 };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.moved += Math.abs(e.clientX - d.x);
        turn.current -= (e.clientX - d.x) * 0.008;
        d.x = e.clientX;
      }}
      onPointerUp={(e) => {
        if (drag.current && drag.current.moved < 6) drop(pick(e));
        drag.current = null;
      }}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}
