import { useEffect, useRef, type RefObject } from 'react';
import data from '../data/zetastar.json';
import { useCanvasSize, useLoop } from '../live/useLoop';

export const END = Math.ceil(data.end);
/** Game seconds shown per real second. */
const SPEED = 10;
const BOT = '#ffc93c';
const AI = '#ff7a61';
const color = (who: number) => (who === 1 ? BOT : AI);

/** The part of the map where the game was played. */
const VIEW = { x: 8, y: 86, w: 160, h: 82 };

type Building = [number, number | null, number, number, number, number, string];
type Death = [number, number, number, number, string, string];
type Arrival = [number, number, number, number, string];
const buildings = data.buildings as Building[];
const deaths = data.deaths as Death[];
const arrivals = data.arrivals as Arrival[];

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Army values at a moment, as [ZetaStar, AI]. */
export function armies(t: number): [number, number] {
  const row = data.stats.filter((s) => s[0] <= t).at(-1) ?? data.stats[0];
  return [row[1], row[3]];
}

/** Losses so far, by side and kind. */
export function losses(t: number, who: number, kind: string): number {
  return deaths.filter((d) => d[0] <= t && d[1] === who && d[4] === kind).length;
}

function drawMap(canvas: HTMLCanvasElement, t: number) {
  const ctx = canvas.getContext('2d')!;
  const k = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  const left = (canvas.width - VIEW.w * k) / 2;
  const top = (canvas.height - VIEW.h * k) / 2;
  const X = (x: number) => left + (x - VIEW.x) * k;
  const Y = (y: number) => top + (VIEW.y + VIEW.h - y) * k;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#2b3654';
  for (let x = 16; x < 168; x += 8) for (let y = 90; y < 168; y += 8) ctx.fillRect(X(x), Y(y), Math.max(1, k * 0.25), Math.max(1, k * 0.25));

  // Where things died earlier stays as a faint mark.
  for (const [at, who, x, y] of deaths) {
    if (at > t) break;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = color(who);
    ctx.fillRect(X(x) - k * 0.3, Y(y) - k * 0.3, k * 0.6, k * 0.6);
  }
  ctx.globalAlpha = 1;

  for (const [from, to, who, x, y, size] of buildings) {
    if (from > t || (to !== null && to <= t)) continue;
    const grow = Math.min(1, 0.4 + (t - from) / 20);
    const s = size * k * grow;
    ctx.fillStyle = color(who);
    ctx.fillRect(X(x) - s / 2, Y(y) - s / 2, s, s);
  }

  // Orders, which show where the bot is sending its units.
  ctx.fillStyle = '#fff';
  for (const [at, x, y] of data.orders) {
    if (at > t) break;
    const age = (t - at) / 5;
    if (age > 1) continue;
    ctx.globalAlpha = (1 - age) * 0.9;
    ctx.beginPath();
    ctx.arc(X(x), Y(y), k * 0.55, 0, 7);
    ctx.fill();
  }

  ctx.lineWidth = Math.max(1, k * 0.25);
  for (const [at, who, x, y] of arrivals) {
    if (at > t) break;
    const age = (t - at) / 6;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = color(who);
    ctx.beginPath();
    ctx.arc(X(x), Y(y), k * (0.6 + age * 1.6), 0, 7);
    ctx.stroke();
  }

  for (const [at, who, x, y, kind] of deaths) {
    if (at > t) break;
    const age = (t - at) / 9;
    if (age > 1) continue;
    const r = k * (kind === 'building' ? 3 : kind === 'army' ? 1.7 : 1) * (0.6 + age * 0.6);
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = color(who);
    ctx.lineWidth = Math.max(1.5, k * 0.5);
    ctx.beginPath();
    ctx.moveTo(X(x) - r, Y(y) - r);
    ctx.lineTo(X(x) + r, Y(y) + r);
    ctx.moveTo(X(x) + r, Y(y) - r);
    ctx.lineTo(X(x) - r, Y(y) + r);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawChart(canvas: HTMLCanvasElement, t: number) {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const dpr = w / canvas.clientWidth;
  const top = 26 * dpr;
  const max = Math.max(...data.stats.map((s) => Math.max(s[1], s[3])));
  const X = (at: number) => (at / END) * w;
  const Y = (v: number) => h - 2 * dpr - (v / max) * (h - top);
  ctx.clearRect(0, 0, w, h);
  for (const [who, col] of [[2, 3], [1, 1]] as const) {
    for (const played of [false, true]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(played ? 0 : X(t), 0, played ? X(t) : w, h);
      ctx.clip();
      ctx.beginPath();
      data.stats.forEach((s, i) => ctx[i ? 'lineTo' : 'moveTo'](X(s[0]), Y(s[col])));
      ctx.strokeStyle = color(who);
      ctx.globalAlpha = played ? 1 : 0.4;
      ctx.lineWidth = 3 * dpr;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(X(t) - dpr, 0, 2 * dpr, h);
}

/** Plays from `t`, calling `onTime` as it goes. Give it a chart to draw the army values too. */
export default function Battle({ t, playing, onTime, chart = false }: { t: number; playing: boolean; onTime: (t: number) => void; chart?: boolean }) {
  const map = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLCanvasElement>(null);
  const draw = () => {
    if (map.current?.width) drawMap(map.current, t);
    if (line.current?.width) drawChart(line.current, t);
  };
  useCanvasSize(map, draw);
  useEffect(draw);
  useLoop(map, (dt) => onTime(Math.min(END, t + (dt / 1000) * SPEED)), playing);

  return (
    <>
      <canvas ref={map} className="battle" role="img" aria-label="Map of the game: ZetaStar’s base on the right, the AI’s on the left" />
      {chart && <Chart canvas={line} draw={draw} />}
    </>
  );
}

function Chart({ canvas, draw }: { canvas: RefObject<HTMLCanvasElement | null>; draw: () => void }) {
  useCanvasSize(canvas, draw);
  return <canvas ref={canvas} className="army-chart" role="img" aria-label="Army value over the game. ZetaStar falls behind, overtakes at 6:19 and ends far ahead." />;
}
