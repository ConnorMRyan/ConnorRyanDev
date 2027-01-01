import { useEffect, useRef, type PointerEvent } from 'react';
import data from '../data/blueprint.json';

export type Point = { x: number; y: number };
export type Layer = keyof typeof data.layers;
export const LAYERS: Layer[] = ['Walls', 'Openings', 'Fixtures', 'Deck', 'Dimensions'];

/** The part of the sheet to show, in PDF points. */
const VIEW = { x: 76, y: 32, w: 800, h: 680 };
const REVEAL_MS = 2600;

const all = LAYERS.flatMap((layer) => data.layers[layer].map((l) => ({ layer, l })));
const ends: { layer: Layer; x: number; y: number }[] = all.flatMap(({ layer, l }) => [
  { layer, x: l[0], y: l[1] },
  { layer, x: l[2], y: l[3] },
]);

export function feet(a: Point, b: Point): string {
  const inches = Math.round((Math.hypot(a.x - b.x, a.y - b.y) / data.pointsPerFoot) * 12);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

interface Props {
  hidden?: ReadonlySet<Layer>;
  points?: Point[];
  onPick?: (p: Point) => void;
  /** Draws the lines in one by one, and again whenever this changes. */
  round?: number;
}

/** The lines BluePrints pulled out of the sample PDF. */
export default function Plan({ hidden, points = [], onPick, round = 0 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hover = useRef<Point | null>(null);
  const redraw = useRef(() => {});
  const started = useRef({ round: -1, at: 0 });

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let frame = 0;

    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const dpr = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const k = Math.min(w / VIEW.w, h / VIEW.h);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ((w - VIEW.w * k) / 2 - VIEW.x * k), dpr * ((h - VIEW.h * k) / 2 - VIEW.y * k));
      ctx.clearRect(-2000, -2000, 6000, 6000);

      const progress = (performance.now() - started.current.at) / REVEAL_MS;
      const count = Math.min(1, progress) * all.length;
      ctx.lineCap = 'round';
      all.forEach(({ layer, l }, i) => {
        if (i >= count || hidden?.has(layer)) return;
        const part = Math.min(1, count - i);
        ctx.strokeStyle = l[4] >= 1 ? '#fff' : '#a9c6ff';
        ctx.lineWidth = Math.max(l[4], 0.8 / k);
        ctx.beginPath();
        ctx.moveTo(l[0], l[1]);
        ctx.lineTo(l[0] + (l[2] - l[0]) * part, l[1] + (l[3] - l[1]) * part);
        ctx.stroke();
      });

      const dot = (p: Point, r: number) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r / k, 0, 7);
        ctx.fill();
      };
      ctx.fillStyle = ctx.strokeStyle = '#ffc93c';
      if (hover.current) dot(hover.current, 5);
      points.forEach((p) => dot(p, 6));
      const to = points[1] ?? hover.current;
      if (points[0] && to) {
        ctx.lineWidth = 3 / k;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        const label = feet(points[0], to);
        ctx.font = `700 ${17 / k}px 'Schibsted Grotesk Variable', sans-serif`;
        const tw = ctx.measureText(label).width + 16 / k;
        const x = (points[0].x + to.x) / 2;
        const y = (points[0].y + to.y) / 2;
        ctx.fillRect(x - tw / 2, y - 15 / k, tw, 30 / k);
        ctx.fillStyle = '#11182b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y);
      }
      if (progress < 1) frame = requestAnimationFrame(draw);
    };

    if (started.current.round !== round) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      started.current = { round, at: still ? -REVEAL_MS : performance.now() };
    }
    redraw.current = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const size = new ResizeObserver(redraw.current);
    size.observe(canvas);
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [hidden, points, round]);

  /** The nearest line end to the pointer, if one is close. */
  const snap = (e: PointerEvent): Point | null => {
    const box = ref.current!.getBoundingClientRect();
    const k = Math.min(box.width / VIEW.w, box.height / VIEW.h);
    const x = (e.clientX - box.left - (box.width - VIEW.w * k) / 2) / k + VIEW.x;
    const y = (e.clientY - box.top - (box.height - VIEW.h * k) / 2) / k + VIEW.y;
    let best: Point | null = null;
    let near = 28 / k;
    for (const p of ends) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < near && !hidden?.has(p.layer)) {
        near = d;
        best = { x: p.x, y: p.y };
      }
    }
    return best;
  };

  return (
    <canvas
      ref={ref}
      className="plan-view"
      role="img"
      aria-label="Floor plan of a small cabin, drawn from the lines BluePrints extracted"
      onPointerMove={onPick && ((e) => { hover.current = snap(e); redraw.current(); })}
      onPointerLeave={onPick && (() => { hover.current = null; redraw.current(); })}
      onClick={onPick && ((e) => { const p = snap(e as unknown as PointerEvent); hover.current = null; if (p) onPick(p); })}
    />
  );
}
